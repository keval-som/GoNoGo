import { aiUsage, getDb } from '@gonogo/database';
import { and, eq, lt, or, sql } from 'drizzle-orm';
import { WorkflowError } from './workflow';

export const AI_DAILY_LIMIT = 10;
export const AI_TOTAL_LIMIT = 100;

// Reserve before contacting the provider. A single conditional UPSERT serializes competing requests.
export async function reserveAiRequest() {
  const day = sql<string>`(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;
  const limitsDisabled = process.env.AI_LIMITS_DISABLED === 'true';
  const accepted = await getDb().insert(aiUsage).values({ scope: 'demo', day, dailyCount: 1, totalCount: 1 })
    .onConflictDoUpdate({
      target: aiUsage.scope,
      set: {
        day,
        dailyCount: sql`CASE WHEN ${aiUsage.day} = ${day} THEN ${aiUsage.dailyCount} + 1 ELSE 1 END`,
        totalCount: sql`${aiUsage.totalCount} + 1`,
      },
      setWhere: limitsDisabled ? undefined : and(lt(aiUsage.totalCount, AI_TOTAL_LIMIT), or(lt(aiUsage.day, day), and(eq(aiUsage.day, day), lt(aiUsage.dailyCount, AI_DAILY_LIMIT)))),
    }).returning({ scope: aiUsage.scope });
  if (!accepted.length) throw new WorkflowError('limit', 'The shared demo AI budget is exhausted for today or overall. You can still save manually.');
}
