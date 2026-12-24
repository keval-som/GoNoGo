import { calendarDate, isTerminal, type Stage } from './workflow';

// Calendar-day thresholds, not business-day or elapsed-hour thresholds.
export const ATTENTION_RULES = {
  new_lead: { idleDays: 2, stageDays: 3 },
  evaluation: { idleDays: 5, stageDays: 10 },
  offer_negotiation: { idleDays: 3, stageDays: 10 },
  under_contract: { idleDays: 3, stageDays: 14 },
} as const;

export type AttentionReason = 'closing_missed' | 'closing_soon' | 'task_overdue' | 'task_today' | 'no_next_action' | 'stale' | 'stuck' | 'closing_this_week';
export type Priority = 'urgent' | 'important' | 'upcoming' | 'normal';
const rank: Record<AttentionReason, number> = {
  closing_missed: 80, closing_soon: 70, task_overdue: 60, task_today: 50,
  no_next_action: 40, stale: 30, stuck: 20, closing_this_week: 10,
};

interface AttentionInput {
  id: string;
  stage: Stage;
  stageEnteredAt: Date;
  lastActivityAt: Date;
  closingDate: string | null;
  nextTask: { dueDate: string } | null;
}

export interface Attention {
  reasons: AttentionReason[];
  priority: Priority;
  rank: number;
  idleDays: number;
  stageDays: number;
  deadline: string | null;
}

const daysBetween = (a: string, b: string) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;

export function assessAttention(deal: AttentionInput, now: Date, timezone: string): Attention {
  const today = calendarDate(now, timezone);
  const idleDays = Math.max(0, daysBetween(calendarDate(deal.lastActivityAt, timezone), today));
  const stageDays = Math.max(0, daysBetween(calendarDate(deal.stageEnteredAt, timezone), today));
  const result: Attention = { reasons: [], priority: 'normal', rank: 0, idleDays, stageDays, deadline: null };
  if (isTerminal(deal.stage)) return result;
  const rules = ATTENTION_RULES[deal.stage];
  const reasons = result.reasons;
  if (deal.nextTask === null) reasons.push('no_next_action');
  else if (deal.nextTask.dueDate < today) reasons.push('task_overdue');
  else if (deal.nextTask.dueDate === today) reasons.push('task_today');
  if (idleDays >= rules.idleDays) reasons.push('stale');
  if (stageDays >= rules.stageDays) reasons.push('stuck');
  const closing = deal.stage === 'under_contract' ? deal.closingDate : null;
  if (closing) {
    const until = daysBetween(today, closing);
    if (until < 0) reasons.push('closing_missed');
    else if (until <= 2) reasons.push('closing_soon');
    else if (until <= 7) reasons.push('closing_this_week');
  }
  reasons.sort((a, b) => rank[b] - rank[a]);
  result.rank = reasons.length ? rank[reasons[0]] : 0;
  result.priority = result.rank >= 60 ? 'urgent' : result.rank >= 20 ? 'important' : result.rank > 0 ? 'upcoming' : 'normal';
  result.deadline = [deal.nextTask?.dueDate, closing].filter((date): date is string => Boolean(date)).sort()[0] ?? null;
  return result;
}

export function compareAttention(a: { id: string; attention: Attention }, b: { id: string; attention: Attention }) {
  return b.attention.rank - a.attention.rank
    || (a.attention.deadline ?? '9999-12-31').localeCompare(b.attention.deadline ?? '9999-12-31')
    || b.attention.idleDays - a.attention.idleDays || a.id.localeCompare(b.id);
}

export function summarizeToday(rows: readonly { deal: { stage: Stage }; attention: Attention }[]) {
  const active = rows.filter((row) => !isTerminal(row.deal.stage));
  return {
    active: active.length,
    urgent: active.filter((row) => row.attention.priority === 'urgent').length,
    dueToday: active.filter((row) => row.attention.reasons.includes('task_today')).length,
    closingThisWeek: active.filter((row) => row.attention.reasons.some((reason) => reason === 'closing_soon' || reason === 'closing_this_week')).length,
    needsAttention: active.filter((row) => row.attention.priority !== 'normal').length,
  };
}
