import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSeedData, type SeedProperty } from '../packages/database/src/seed-data';
import { assessAttention, type Attention } from '../packages/server/src/attention';
import { isAtRisk, pipelineValueCents, summarizeManagerPipeline } from '../packages/server/src/manager';
import type { Stage } from '../packages/server/src/workflow';

const none: Attention = { reasons: [], priority: 'normal', rank: 0, idleDays: 0, stageDays: 0, deadline: null };
const makeRow = (stage: Stage, attention: Attention = none, agent = { id: 'daniel', name: 'Daniel' }) => ({
  deal: { stage, offerAmount: '90000.25', contractAmount: '95000.10' }, property: { listPrice: '100000.99' }, agent, attention,
});

describe('manager pipeline summary', () => {
  it('uses stage-specific nominal values in integer cents', () => {
    expect(pipelineValueCents(makeRow('new_lead'))).toBe(10000099);
    expect(pipelineValueCents(makeRow('evaluation'))).toBe(10000099);
    expect(pipelineValueCents(makeRow('offer_negotiation'))).toBe(9000025);
    expect(pipelineValueCents(makeRow('under_contract'))).toBe(9500010);
    expect(pipelineValueCents(makeRow('closed'))).toBe(9500010);
    expect(pipelineValueCents(makeRow('lost'))).toBe(9500010);
    expect(pipelineValueCents({ ...makeRow('lost'), deal: { stage: 'lost', offerAmount: null, contractAmount: null } })).toBe(10000099);
  });

  it('counts the entire pipeline, excluding terminal deals from active values and risk', () => {
    const attention: Attention = { ...none, reasons: ['task_overdue', 'stuck', 'stale'], priority: 'urgent', rank: 60 };
    const rows = [makeRow('new_lead', attention), makeRow('evaluation'), makeRow('closed', attention), makeRow('lost', attention, { id: 'alex', name: 'Alex' })];
    const summary = summarizeManagerPipeline(rows);
    expect(summary).toMatchObject({ total: 4, active: 2, activeValueCents: 20000198, urgent: 1, overdue: 1, stuck: 1, atRisk: 1 });
    expect(summary.stages.map((stage) => stage.count)).toEqual([1, 1, 0, 0, 1, 1]);
    expect(summary.agents).toEqual([{ id: 'daniel', name: 'Daniel', active: 2, urgent: 1, stuck: 1, overdue: 1, atRisk: 1 }, { id: 'alex', name: 'Alex', active: 0, urgent: 0, stuck: 0, overdue: 0, atRisk: 0 }]);
  });

  it('distinguishes routine due-today work from issues needing management attention', () => {
    expect(isAtRisk(makeRow('evaluation', { ...none, reasons: ['task_today'], priority: 'important' }))).toBe(false);
    expect(isAtRisk(makeRow('new_lead', { ...none, reasons: ['no_next_action', 'stale'], priority: 'important' }))).toBe(true);
    expect(isAtRisk(makeRow('under_contract', { ...none, reasons: ['closing_soon'], priority: 'urgent' }))).toBe(true);
    expect(isAtRisk(makeRow('closed', { ...none, reasons: ['task_overdue'], priority: 'urgent' }))).toBe(false);
  });

  it('handles the empty pipeline and reconciles the actual 30 seed scenarios', () => {
    expect(summarizeManagerPipeline([])).toMatchObject({ total: 0, active: 0, activeValueCents: 0, atRisk: 0, agents: [] });
    const now = new Date('2026-12-24T18:00:00Z');
    const data = buildSeedData(JSON.parse(readFileSync(new URL('../data/properties.json', import.meta.url), 'utf8')) as SeedProperty[], now);
    const rows = data.deals.map((deal) => {
      const agent = data.users.find((user) => user.id === deal.agentId)!;
      const property = data.properties.find((p) => p.id === deal.propertyId)!;
      const nextTask = data.tasks.find((t) => t.dealId === deal.id) ?? null;
      return { deal: { stage: deal.stage!, offerAmount: deal.offerAmount ?? null, contractAmount: deal.contractAmount ?? null }, property, agent: { id: agent.id!, name: agent.name },
        attention: assessAttention({ id: deal.id!, stage: deal.stage!, stageEnteredAt: deal.stageEnteredAt!, lastActivityAt: deal.lastActivityAt!, closingDate: deal.closingDate ?? null, nextTask }, now, agent.timezone) };
    });
    const summary = summarizeManagerPipeline(rows);
    expect(summary.total).toBe(30);
    expect(summary.active).toBe(25);
    expect(summary.stages.map((stage) => stage.count)).toEqual([6, 8, 7, 4, 2, 3]);
    expect(summary.agents.reduce((count, agent) => count + agent.active, 0)).toBe(25);
    expect(summary.activeValueCents).toBe(summary.stages.slice(0, 4).reduce((sum, stage) => sum + stage.valueCents, 0));
  });
});
