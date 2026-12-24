import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSeedData, type SeedProperty } from '../packages/database/src/seed-data';

const source = JSON.parse(readFileSync(new URL('../data/properties.json', import.meta.url), 'utf8')) as SeedProperty[];
const now = new Date('2026-12-24T17:00:00Z');
const seed = buildSeedData(source, now);

describe('synthetic seed scenarios', () => {
  it('uses Eastern calendar dates for all demo users', () => {
    const midnight = buildSeedData(source, new Date('2026-12-25T05:30:00Z'));
    expect(midnight.users.every((user) => user.timezone === 'America/New_York')).toBe(true);
    expect(midnight.tasks.some((task) => task.dueDate === '2026-12-25')).toBe(true);
  });
  it('keeps all 30 original property statuses and prices unchanged', () => {
    expect(seed.properties).toHaveLength(30);
    for (const p of seed.properties) {
      const original = source.find((item) => item.id === p.id)!;
      expect(p.listingStatus).toBe(original.status);
      expect(Number(p.listPrice)).toBe(original.list_price);
    }
  });

  it('covers all stages and two agents without assigning deals to the manager', () => {
    expect(seed.deals).toHaveLength(30);
    expect(seed.deals.reduce<Record<string, number>>((counts, deal) => {
      counts[deal.stage!] = (counts[deal.stage!] ?? 0) + 1;
      return counts;
    }, {})).toEqual({ new_lead: 6, evaluation: 8, offer_negotiation: 7, under_contract: 4, closed: 2, lost: 3 });
    expect(new Set(seed.deals.map((deal) => deal.agentId))).toEqual(new Set(seed.users.filter((user) => user.role === 'agent').map((user) => user.id)));
  });

  it('has at most one pending action per deal, no terminal tasks, and realistic deadlines', () => {
    expect(new Set(seed.tasks.map((task) => task.dealId)).size).toBe(seed.tasks.length);
    for (const task of seed.tasks) {
      const deal = seed.deals.find((item) => item.id === task.dealId)!;
      expect(['closed', 'lost']).not.toContain(deal.stage);
      expect(task.createdAt!.getTime()).toBeGreaterThanOrEqual(deal.createdAt!.getTime());
    }
    expect(seed.tasks.some((task) => task.dueDate < '2026-12-24')).toBe(true);
    expect(seed.tasks.some((task) => task.dueDate === '2026-12-24')).toBe(true);
    expect(seed.deals.some((deal) => deal.stage === 'under_contract' && deal.closingDate === '2026-12-25')).toBe(true);
  });

  it('has chronological history and the price/reason required by advanced stages', () => {
    for (const deal of seed.deals) {
      expect(deal.createdAt!.getTime()).toBeLessThanOrEqual(deal.stageEnteredAt!.getTime());
      expect(deal.stageEnteredAt!.getTime()).toBeLessThanOrEqual(deal.lastActivityAt!.getTime());
      expect(deal.lastActivityAt!.getTime()).toBeLessThanOrEqual(now.getTime());
      expect(seed.activities.some((activity) => activity.dealId === deal.id && activity.type === 'deal_created')).toBe(true);
      if (['offer_negotiation', 'under_contract', 'closed'].includes(deal.stage!)) expect(Number(deal.offerAmount)).toBeGreaterThan(0);
      if (['under_contract', 'closed'].includes(deal.stage!)) {
        expect(Number(deal.contractAmount)).toBeGreaterThan(0);
        expect(deal.closingDate).toBeTruthy();
      }
      if (deal.stage === 'lost') expect(deal.lostReason).toBeTruthy();
    }
    expect(seed.activities.every((activity) => activity.createdAt!.getTime() <= now.getTime())).toBe(true);
  });

  it('uses stable IDs when regenerated later', () => {
    const later = buildSeedData(source, new Date(now.getTime() + 86_400_000));
    for (const table of ['users', 'properties', 'deals', 'tasks', 'activities'] as const) {
      expect(later[table].map((row) => row.id)).toEqual(seed[table].map((row) => row.id));
    }
  });
});
