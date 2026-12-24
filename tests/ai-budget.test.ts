import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { aiUsage } from '../packages/database/src/schema';
import { AI_DAILY_LIMIT, AI_TOTAL_LIMIT, reserveAiRequest } from '../packages/server/src/ai-budget';

const { returning, conflict, values, insert } = vi.hoisted(() => {
  const returning = vi.fn();
  const conflict = vi.fn(() => ({ returning }));
  const values = vi.fn(() => ({ onConflictDoUpdate: conflict }));
  const insert = vi.fn(() => ({ values }));
  return { returning, conflict, values, insert };
});

vi.mock('@gonogo/database', async () => ({
  ...await import('../packages/database/src/schema'), getDb: () => ({ insert }),
}));

describe('shared AI budget', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('AI_LIMITS_DISABLED', 'false'); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('uses a conditional atomic upsert with UTC day rollover and both budget limits', async () => {
    returning.mockResolvedValue([{ scope: 'demo' }]);
    await reserveAiRequest();
    expect(insert).toHaveBeenCalledOnce();
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ scope: 'demo', dailyCount: 1, totalCount: 1 }));
    const config = (conflict.mock.calls as unknown[][])[0][0] as { target: unknown; setWhere: SQL };
    expect(config.target).toBe(aiUsage.scope);
    const dialect = new PgDialect();
    const condition = dialect.sqlToQuery(config.setWhere);
    expect(condition.sql).toContain('"ai_usage"."total_count" <');
    expect(condition.sql).toContain('"ai_usage"."daily_count" <');
    expect(condition.sql).toContain('"ai_usage"."day" < (CURRENT_TIMESTAMP AT TIME ZONE \'UTC\')::date');
    expect(condition.params).toEqual([AI_TOTAL_LIMIT, AI_DAILY_LIMIT]);
  });

  it('rejects a reservation when the conditional update returns no row', async () => {
    returning.mockResolvedValue([]);
    await expect(reserveAiRequest()).rejects.toMatchObject({ code: 'limit' });
  });

  it('continues counting attempts without enforcing limits when explicitly disabled', async () => {
    vi.stubEnv('AI_LIMITS_DISABLED', 'true');
    returning.mockResolvedValue([{ scope: 'demo' }]);
    await reserveAiRequest();
    expect(insert).toHaveBeenCalledOnce();
    expect(conflict).toHaveBeenCalledWith(expect.objectContaining({ setWhere: undefined }));
  });

  it('propagates database failure rather than allowing unmetered requests', async () => {
    returning.mockRejectedValue(new Error('Database unavailable'));
    await expect(reserveAiRequest()).rejects.toThrow('Database unavailable');
  });
});
