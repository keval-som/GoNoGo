import { activities, deals, getDb, properties, tasks, users } from '@gonogo/database';
import { and, desc, eq } from 'drizzle-orm';
import { assessAttention, compareAttention } from './attention';
import { prepareQuickUpdate } from './quick-update';
import { calendarDate, canEditDeal, canReadDeal, isTerminal, prepareDealChange, prepareStageChange, requireActive, requireDate, requiredText, STAGE_LABELS, WorkflowError, type StageChange, type StageFields } from './workflow';

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

async function getActor(db: Db | Tx, actorId: string) {
  const [actor] = await db.select().from(users).where(eq(users.id, actorId));
  if (!actor) throw new WorkflowError('not_found', 'Demo user not found.');
  return actor;
}

// All writes acquire the deal lock first. This serializes stage and pending-task changes.
async function lockOwnedDeal(tx: Tx, actorId: string, dealId: string) {
  const actor = await getActor(tx, actorId);
  if (actor.role !== 'agent') throw new WorkflowError('forbidden', 'Managers have read-only access.');
  const [deal] = await tx.select().from(deals).where(and(eq(deals.id, dealId), eq(deals.agentId, actor.id))).for('update');
  if (!deal || !canEditDeal(actor, deal.agentId)) throw new WorkflowError('not_found', 'Deal not found.');
  return { actor, deal };
}

const pendingFor = (dealId: string) => and(eq(tasks.dealId, dealId), eq(tasks.status, 'pending'));

export async function listDealsForViewer(actorId: string, now = new Date()) {
  const db = getDb();
  const actor = await getActor(db, actorId);
  const rows = await db.select({ deal: deals, property: properties, agent: { id: users.id, name: users.name, timezone: users.timezone }, nextTask: tasks })
    .from(deals).innerJoin(properties, eq(deals.propertyId, properties.id))
    .innerJoin(users, eq(deals.agentId, users.id)).leftJoin(tasks, and(eq(tasks.dealId, deals.id), eq(tasks.status, 'pending')))
    .where(actor.role === 'agent' ? eq(deals.agentId, actor.id) : undefined);
  return rows.map((row) => ({ ...row, id: row.deal.id, attention: assessAttention({ ...row.deal, nextTask: row.nextTask }, now, row.agent.timezone) })).sort(compareAttention);
}

export async function getDealHistory(actorId: string, dealId: string, limit?: number) {
  const db = getDb();
  const actor = await getActor(db, actorId);
  const [deal] = await db.select({ agentId: deals.agentId }).from(deals).where(eq(deals.id, dealId));
  if (!deal || !canReadDeal(actor, deal.agentId)) throw new WorkflowError('not_found', 'Deal not found.');
  const query = db.select({ activity: activities, author: users.name }).from(activities)
    .innerJoin(users, eq(activities.userId, users.id)).where(eq(activities.dealId, dealId))
    .orderBy(desc(activities.createdAt), desc(activities.id));
  return limit === undefined ? query : query.limit(limit);
}

export async function changeDealStage(actorId: string, dealId: string, input: StageChange, now = new Date()) {
  return getDb().transaction(async (tx) => {
    const { deal, actor } = await lockOwnedDeal(tx, actorId, dealId);
    const next = prepareStageChange(deal, input, calendarDate(now, actor.timezone));
    return applyStageChange(tx, actor.id, dealId, deal, next, now);
  });
}

async function applyStageChange(tx: Tx, actorId: string, dealId: string, deal: StageFields, next: StageFields, now: Date) {
    const [updated] = await tx.update(deals).set({ ...next, stageEnteredAt: now, lastActivityAt: now, updatedAt: now }).where(eq(deals.id, dealId)).returning();
    const cancelledTasks = isTerminal(next.stage)
      ? await tx.update(tasks).set({ status: 'cancelled' }).where(pendingFor(dealId)).returning({ id: tasks.id }) : [];
    await tx.insert(activities).values({
      dealId, userId: actorId, type: 'stage_changed', createdAt: now,
      description: `${STAGE_LABELS[deal.stage]} → ${STAGE_LABELS[next.stage]}`,
      metadata: { from: deal.stage, to: next.stage, previousOfferAmount: deal.offerAmount, previousContractAmount: deal.contractAmount,
        previousClosingDate: deal.closingDate, offerAmount: next.offerAmount, contractAmount: next.contractAmount,
        closingDate: next.closingDate, lostReason: next.lostReason, cancelledTaskIds: cancelledTasks.map((t) => t.id) },
    });
    return updated;
}

export async function addDealNote(actorId: string, dealId: string, note: string, now = new Date()) {
  const description = requiredText(note, 'Note', 4000);
  return getDb().transaction(async (tx) => {
    const { actor } = await lockOwnedDeal(tx, actorId, dealId);
    const [activity] = await tx.insert(activities).values({ dealId, userId: actor.id, type: 'note', description, createdAt: now }).returning();
    await tx.update(deals).set({ lastActivityAt: now, updatedAt: now }).where(eq(deals.id, dealId));
    return activity;
  });
}

export async function setNextAction(actorId: string, dealId: string, input: { title: string; dueDate: string }, now = new Date()) {
  const title = requiredText(input.title, 'Next action', 200);
  const dueDate = requireDate(input.dueDate, 'Due date');
  return getDb().transaction(async (tx) => {
    const { actor, deal } = await lockOwnedDeal(tx, actorId, dealId);
    requireActive(deal.stage);
    return scheduleTask(tx, actor.id, dealId, title, dueDate, now);
  });
}

async function scheduleTask(tx: Tx, actorId: string, dealId: string, title: string, dueDate: string, now: Date) {
  const [previous] = await tx.select().from(tasks).where(pendingFor(dealId));
  if (previous?.title === title && previous.dueDate === dueDate) return previous;
  const [task] = previous
    ? await tx.update(tasks).set({ title, dueDate }).where(eq(tasks.id, previous.id)).returning()
    : await tx.insert(tasks).values({ dealId, title, dueDate, createdAt: now }).returning();
  await tx.insert(activities).values({ dealId, userId: actorId, type: previous ? 'task_rescheduled' : 'task_scheduled', createdAt: now,
    description: `Next action: ${title}`, metadata: { taskId: task.id, dueDate, previousTitle: previous?.title ?? null, previousDueDate: previous?.dueDate ?? null } });
  // A scheduling edit is administrative; it must not hide an inactive deal.
  await tx.update(deals).set({ updatedAt: now }).where(eq(deals.id, dealId));
  return task;
}

export async function completeNextAction(actorId: string, dealId: string, taskId: string, now = new Date()) {
  return getDb().transaction(async (tx) => {
    const { actor, deal } = await lockOwnedDeal(tx, actorId, dealId);
    requireActive(deal.stage);
    return completeTask(tx, actor.id, dealId, taskId, now);
  });
}

async function completeTask(tx: Tx, actorId: string, dealId: string, taskId: string, now: Date) {
  const [task] = await tx.update(tasks).set({ status: 'completed', completedAt: now })
    .where(and(pendingFor(dealId), eq(tasks.id, taskId))).returning();
  if (!task) throw new WorkflowError('conflict', 'This task is no longer pending on the deal.');
  await tx.insert(activities).values({ dealId, userId: actorId, type: 'task_completed', createdAt: now,
    description: `Completed: ${task.title}`, metadata: { taskId } });
  await tx.update(deals).set({ lastActivityAt: now, updatedAt: now }).where(eq(deals.id, dealId));
  return task;
}

export async function saveQuickUpdate(actorId: string, dealId: string, input: Parameters<typeof prepareQuickUpdate>[0], now = new Date()) {
  const { note, next, completeTaskId, dealChange, expectedStage } = prepareQuickUpdate(input);
  return getDb().transaction(async (tx) => {
    const { actor, deal } = await lockOwnedDeal(tx, actorId, dealId);
    requireActive(deal.stage);
    if (dealChange && expectedStage !== deal.stage) throw new WorkflowError('conflict', 'The deal stage has changed. Review the update again.');
    const nextDeal = dealChange ? prepareDealChange(deal, dealChange, calendarDate(now, actor.timezone)) : null;
    if (completeTaskId) await completeTask(tx, actor.id, dealId, completeTaskId, now);
    if (nextDeal) {
      if (nextDeal.stage !== deal.stage) await applyStageChange(tx, actor.id, dealId, deal, nextDeal, now);
      else if (nextDeal.offerAmount !== deal.offerAmount || nextDeal.contractAmount !== deal.contractAmount || nextDeal.closingDate !== deal.closingDate) {
        await tx.update(deals).set({ ...nextDeal, updatedAt: now }).where(eq(deals.id, dealId));
        const changes = [
          nextDeal.offerAmount !== deal.offerAmount && `Offer: $${deal.offerAmount} to $${nextDeal.offerAmount}`,
          nextDeal.contractAmount !== deal.contractAmount && `Contract: $${deal.contractAmount} to $${nextDeal.contractAmount}`,
          nextDeal.closingDate !== deal.closingDate && `Closing: ${deal.closingDate} to ${nextDeal.closingDate}`,
        ].filter(Boolean).join('; ');
        await tx.insert(activities).values({ dealId, userId: actor.id, type: nextDeal.offerAmount !== deal.offerAmount ? 'offer_updated' : 'note', description: changes, createdAt: now,
          metadata: { previousOfferAmount: deal.offerAmount, previousContractAmount: deal.contractAmount, previousClosingDate: deal.closingDate, offerAmount: nextDeal.offerAmount, contractAmount: nextDeal.contractAmount, closingDate: nextDeal.closingDate } });
      }
    }
    if (next) await scheduleTask(tx, actor.id, dealId, next.title, next.dueDate, now);
    await tx.insert(activities).values({ dealId, userId: actor.id, type: 'note', description: note, createdAt: now });
    await tx.update(deals).set({ lastActivityAt: now, updatedAt: now }).where(eq(deals.id, dealId));
  });
}
