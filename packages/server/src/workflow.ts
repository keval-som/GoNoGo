import type { deals, users } from '@gonogo/database';

export type Stage = typeof deals.$inferSelect.stage;
type Deal = typeof deals.$inferSelect;
type Actor = Pick<typeof users.$inferSelect, 'id' | 'role'>;

export const STAGES = ['new_lead', 'evaluation', 'offer_negotiation', 'under_contract', 'closed', 'lost'] as const;
export const STAGE_LABELS: Record<Stage, string> = {
  new_lead: 'New Lead', evaluation: 'Evaluation', offer_negotiation: 'Offer & Negotiation',
  under_contract: 'Under Contract', closed: 'Closed', lost: 'Lost',
};

const transitions: Record<Stage, readonly Stage[]> = {
  new_lead: ['evaluation', 'lost'],
  evaluation: ['new_lead', 'offer_negotiation', 'lost'],
  offer_negotiation: ['evaluation', 'under_contract', 'lost'],
  under_contract: ['offer_negotiation', 'closed', 'lost'],
  closed: [], lost: [],
};

export class WorkflowError extends Error {
  constructor(public readonly code: 'invalid' | 'forbidden' | 'not_found' | 'conflict' | 'limit', message: string) {
    super(message);
    this.name = 'WorkflowError';
  }
}

export const isTerminal = (stage: Stage): stage is 'closed' | 'lost' => stage === 'closed' || stage === 'lost';
export const allowedTransitions = (stage: Stage) => transitions[stage];
export const canReadDeal = (actor: Actor, agentId: string) => actor.role === 'manager' || actor.id === agentId;
export const canEditDeal = (actor: Actor, agentId: string) => actor.role === 'agent' && actor.id === agentId;

export function requireActive(stage: Stage) {
  if (isTerminal(stage)) throw new WorkflowError('conflict', 'Closed and lost deals cannot have pending actions.');
}

export function requiredText(value: string, label: string, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new WorkflowError('invalid', `${label} must contain 1–${max} characters.`);
  }
  return value.trim();
}

export function calendarDate(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (key: string) => parts.find((p) => p.type === key)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function requireDate(value: string | null | undefined, label: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    throw new WorkflowError('invalid', `${label} must be a valid calendar date.`);
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new WorkflowError('invalid', `${label} must be a valid calendar date.`);
  }
  return value;
}

function requireMoney(value: string | null | undefined, label: string): string {
  if (typeof value !== 'string' || !/^\d{1,10}(\.\d{1,2})?$/.test(value) || Number(value) <= 0) {
    throw new WorkflowError('invalid', `${label} must be a positive amount with up to two decimal places.`);
  }
  return value;
}

export interface StageChange {
  to: Stage;
  offerAmount?: string;
  contractAmount?: string;
  closingDate?: string;
  lostReason?: string;
}

export type StageFields = Pick<Deal, 'stage' | 'offerAmount' | 'contractAmount' | 'closingDate' | 'lostReason'>;

// A backward move clears obsolete current-stage values; the activity log retains the previous values.
export function prepareStageChange(deal: StageFields, input: StageChange, today: string): StageFields {
  if (!allowedTransitions(deal.stage).includes(input.to)) {
    throw new WorkflowError('invalid', `Cannot move from ${STAGE_LABELS[deal.stage]} to ${STAGE_LABELS[input.to] ?? 'an unknown stage'}.`);
  }
  const next: StageFields = { stage: input.to, offerAmount: deal.offerAmount, contractAmount: deal.contractAmount, closingDate: deal.closingDate, lostReason: null };
  if (input.to === 'lost') {
    next.lostReason = requiredText(input.lostReason ?? '', 'Lost reason', 1000);
  } else if (input.to === 'new_lead' || input.to === 'evaluation') {
    next.offerAmount = next.contractAmount = next.closingDate = null;
  } else {
    next.offerAmount = requireMoney(input.offerAmount ?? deal.offerAmount, 'Offer amount');
    if (input.to === 'offer_negotiation') {
      next.contractAmount = next.closingDate = null;
    } else {
      next.contractAmount = requireMoney(input.contractAmount ?? deal.contractAmount, 'Contract amount');
      // The final closing date represents actual closure; the previous planned date remains in history.
      next.closingDate = requireDate(input.closingDate ?? (input.to === 'closed' ? today : deal.closingDate), 'Closing date');
      if (input.to === 'closed' && next.closingDate > today) throw new WorkflowError('invalid', 'Actual closing date cannot be in the future.');
    }
  }
  return next;
}

// An explicit update to existing terms must not silently change the deal stage.
export function prepareDealChange(deal: StageFields, input: StageChange, today: string): StageFields {
  if (input.to !== deal.stage) return prepareStageChange(deal, input, today);
  requireActive(deal.stage);
  const fields = { stage: deal.stage, offerAmount: deal.offerAmount, contractAmount: deal.contractAmount, closingDate: deal.closingDate, lostReason: deal.lostReason };
  if (deal.stage === 'offer_negotiation' && input.offerAmount && !input.contractAmount && !input.closingDate && !input.lostReason) {
    return { ...fields, offerAmount: requireMoney(input.offerAmount, 'Offer amount') };
  }
  if (deal.stage === 'under_contract' && !input.offerAmount && !input.lostReason && (input.contractAmount || input.closingDate)) {
    return { ...fields, contractAmount: requireMoney(input.contractAmount ?? deal.contractAmount, 'Contract amount'), closingDate: requireDate(input.closingDate ?? deal.closingDate, 'Closing date') };
  }
  throw new WorkflowError('invalid', 'These terms cannot be edited in the current stage.');
}
