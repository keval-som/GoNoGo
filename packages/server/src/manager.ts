import { type Attention } from './attention';
import { isTerminal, STAGES, type Stage } from './workflow';

interface PipelineRow {
  deal: { stage: Stage; offerAmount: string | null; contractAmount: string | null };
  property: { listPrice: string };
  agent: { id: string; name: string };
  attention: Attention;
}

// Nominal deal value in cents, not revenue or a probability-weighted forecast.
export function pipelineValueCents(row: Pick<PipelineRow, 'deal' | 'property'>) {
  const { deal, property } = row;
  const amount = deal.stage === 'closed' || deal.stage === 'under_contract'
    ? deal.contractAmount ?? deal.offerAmount ?? property.listPrice
    : deal.stage === 'offer_negotiation' ? deal.offerAmount ?? property.listPrice
      : deal.stage === 'lost' ? deal.contractAmount ?? deal.offerAmount ?? property.listPrice : property.listPrice;
  return Math.round(Number(amount) * 100);
}

export function isAtRisk(row: Pick<PipelineRow, 'deal' | 'attention'>) {
  return !isTerminal(row.deal.stage) && row.attention.reasons.some((reason) =>
    ['closing_missed', 'closing_soon', 'task_overdue', 'no_next_action', 'stale', 'stuck'].includes(reason));
}

const sumValue = (rows: readonly PipelineRow[]) => rows.reduce((total, row) => total + pipelineValueCents(row), 0);
const countStuck = (rows: readonly PipelineRow[]) => rows.filter((row) => !isTerminal(row.deal.stage) && row.attention.reasons.includes('stuck')).length;

export function summarizeManagerPipeline(rows: readonly PipelineRow[]) {
  const active = rows.filter((row) => !isTerminal(row.deal.stage));
  const agents = new Map<string, { id: string; name: string; active: number; urgent: number; stuck: number; overdue: number; atRisk: number }>();
  for (const row of rows) {
    const stats = agents.get(row.agent.id) ?? { ...row.agent, active: 0, urgent: 0, stuck: 0, overdue: 0, atRisk: 0 };
    if (!isTerminal(row.deal.stage)) {
      stats.active++;
      if (row.attention.priority === 'urgent') stats.urgent++;
      if (row.attention.reasons.includes('stuck')) stats.stuck++;
      if (row.attention.reasons.includes('task_overdue')) stats.overdue++;
      if (isAtRisk(row)) stats.atRisk++;
    }
    agents.set(row.agent.id, stats);
  }
  return {
    total: rows.length,
    active: active.length,
    activeValueCents: sumValue(active),
    urgent: active.filter((row) => row.attention.priority === 'urgent').length,
    stuck: countStuck(active),
    overdue: active.filter((row) => row.attention.reasons.includes('task_overdue')).length,
    atRisk: active.filter(isAtRisk).length,
    stages: STAGES.map((stage) => {
      const inStage = rows.filter((row) => row.deal.stage === stage);
      return { stage, count: inStage.length, valueCents: sumValue(inStage), stuck: countStuck(inStage) };
    }),
    agents: [...agents.values()].sort((a, b) => b.urgent - a.urgent || b.atRisk - a.atRisk || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
  };
}
