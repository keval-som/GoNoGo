import { describe, expect, it } from 'vitest';
import { assessAttention, ATTENTION_RULES, compareAttention, summarizeToday } from '../packages/server/src/attention';
import { calendarDate, type Stage } from '../packages/server/src/workflow';

const now = new Date('2026-12-24T18:00:00Z');
const zone = 'America/Chicago';
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);
const base = { id: 'a', stage: 'evaluation' as Stage, stageEnteredAt: ago(1), lastActivityAt: ago(1), closingDate: null as string | null, nextTask: { dueDate: '2026-12-25' } as { dueDate: string } | null };
const assess = (overrides: Partial<typeof base> = {}) => assessAttention({ ...base, ...overrides }, now, zone);

describe('deterministic attention rules', () => {
  it('uses the agent calendar date, including across midnight and DST', () => {
    expect(calendarDate(new Date('2026-12-25T05:30:00Z'), 'America/New_York')).toBe('2026-12-25');
    expect(calendarDate(new Date('2026-07-01T04:30:00Z'), 'America/New_York')).toBe('2026-07-01');
    expect(calendarDate(new Date('2026-12-25T02:00:00Z'), zone)).toBe('2026-12-24');
    expect(assessAttention({ ...base, nextTask: { dueDate: '2026-12-24' } }, new Date('2026-12-25T02:00:00Z'), zone).reasons).toContain('task_today');
    const spring = assessAttention({ ...base, stage: 'new_lead', stageEnteredAt: new Date('2026-03-07T18:00:00Z'), lastActivityAt: new Date('2026-03-07T18:00:00Z'), nextTask: null }, new Date('2026-03-09T17:00:00Z'), zone);
    expect(spring.idleDays).toBe(2);
    expect(spring.reasons).toContain('stale');
  });

  it('flags overdue tasks, tasks due today, and missing next actions', () => {
    expect(assess({ nextTask: { dueDate: '2026-12-23' } })).toMatchObject({ reasons: ['task_overdue'], priority: 'urgent' });
    expect(assess({ nextTask: { dueDate: '2026-12-24' } })).toMatchObject({ reasons: ['task_today'], priority: 'important' });
    expect(assess({ nextTask: null })).toMatchObject({ reasons: ['no_next_action'], priority: 'important' });
    expect(assess()).toMatchObject({ reasons: [], priority: 'normal' });
  });

  it('applies stage-specific thresholds exactly and distinguishes inactivity from stage age', () => {
    for (const [stage, rules] of Object.entries(ATTENTION_RULES)) {
      expect(assess({ stage: stage as Stage, lastActivityAt: ago(rules.idleDays - 1) }).reasons).not.toContain('stale');
      expect(assess({ stage: stage as Stage, lastActivityAt: ago(rules.idleDays) }).reasons).toContain('stale');
      expect(assess({ stage: stage as Stage, stageEnteredAt: ago(rules.stageDays - 1) }).reasons).not.toContain('stuck');
      expect(assess({ stage: stage as Stage, stageEnteredAt: ago(rules.stageDays), lastActivityAt: ago(0) }).reasons).toEqual(['stuck']);
    }
  });

  it('distinguishes missed, imminent and upcoming closings and ignores completed deals', () => {
    expect(assess({ stage: 'under_contract', closingDate: '2026-12-23' })).toMatchObject({ reasons: ['closing_missed'], priority: 'urgent' });
    expect(assess({ stage: 'under_contract', closingDate: '2026-12-26' })).toMatchObject({ reasons: ['closing_soon'], priority: 'urgent' });
    expect(assess({ stage: 'under_contract', closingDate: '2026-12-31' })).toMatchObject({ reasons: ['closing_this_week'], priority: 'upcoming' });
    expect(assess({ stage: 'under_contract', closingDate: '2027-01-01' }).reasons).toEqual([]);
    for (const stage of ['closed', 'lost'] as const) {
      expect(assess({ stage, closingDate: '2026-12-23', nextTask: null, lastActivityAt: ago(30), stageEnteredAt: ago(30) })).toMatchObject({ reasons: [], priority: 'normal', rank: 0 });
    }
  });

  it('sorts using the strongest reason, earliest deadline, longest idle time, then stable ID', () => {
    const items = [
      { id: 'today', attention: assess({ nextTask: { dueDate: '2026-12-24' } }) },
      { id: 'overdue-b', attention: assess({ nextTask: { dueDate: '2026-12-23' } }) },
      { id: 'overdue-a', attention: assess({ nextTask: { dueDate: '2026-12-23' } }) },
      { id: 'long-idle', attention: assess({ nextTask: { dueDate: '2026-12-23' }, lastActivityAt: ago(6) }) },
      { id: 'earlier', attention: assess({ nextTask: { dueDate: '2026-12-22' } }) },
      { id: 'missed', attention: assess({ stage: 'under_contract', closingDate: '2026-12-23', nextTask: null }) },
    ];
    expect(items.sort(compareAttention).map((item) => item.id)).toEqual(['missed', 'earlier', 'long-idle', 'overdue-a', 'overdue-b', 'today']);
    expect(items[0].attention.reasons).toEqual(['closing_missed', 'no_next_action']);
  });

  it('counts each deal once in the daily brief and includes tasks due today even on urgent deals', () => {
    const rows = [
      { deal: { stage: 'under_contract' as const }, attention: assess({ stage: 'under_contract', closingDate: '2026-12-25', nextTask: { dueDate: '2026-12-24' } }) },
      { deal: { stage: 'evaluation' as const }, attention: assess({ nextTask: null }) },
      { deal: { stage: 'evaluation' as const }, attention: assess() },
      { deal: { stage: 'closed' as const }, attention: assess({ stage: 'closed', closingDate: '2026-12-23' }) },
    ];
    expect(summarizeToday(rows)).toEqual({ active: 3, urgent: 1, dueToday: 1, closingThisWeek: 1, needsAttention: 2 });
    expect(summarizeToday([])).toEqual({ active: 0, urgent: 0, dueToday: 0, closingThisWeek: 0, needsAttention: 0 });
  });
});
