'use server';

import { revalidatePath } from 'next/cache';
import { addDealNote, calendarDate, changeDealStage, completeNextAction, getDealHistory, interpretNote, requireActive, requiredText, reserveAiRequest, saveQuickUpdate, setNextAction, STAGES, WorkflowError, type NoteSuggestion, type Stage } from '@gonogo/server';
import { DEMO_AGENT, loadAgentDeals } from '@/lib/agent';

export type ActionState = { status: 'idle' | 'success' | 'error'; message: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const field = (form: FormData, name: string) => { const value = form.get(name); return typeof value === 'string' ? value : ''; };

export async function saveDealAction(dealId: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  if (typeof dealId !== 'string' || !uuid.test(dealId) || !(form instanceof FormData)) return { status: 'error', message: 'Invalid update.' };
  const intent = field(form, 'intent');
  let message: string;
  try {
    switch (intent) {
      case 'note':
        await addDealNote(DEMO_AGENT.id, dealId, field(form, 'note'));
        message = 'Note saved.'; break;
      case 'quick-update': {
        const completeTaskId = field(form, 'completeTaskId') || undefined;
        if (completeTaskId && !uuid.test(completeTaskId)) throw new WorkflowError('invalid', 'Invalid task.');
        const to = field(form, 'quickStage') as Stage;
        const expectedStage = field(form, 'expectedStage') as Stage;
        if (to && (!STAGES.includes(to) || !STAGES.includes(expectedStage))) throw new WorkflowError('invalid', 'Choose a valid stage.');
        const dealChange = to ? { to, offerAmount: field(form, 'quickOffer') || undefined, contractAmount: field(form, 'quickContract') || undefined, closingDate: field(form, 'quickClosing') || undefined, lostReason: field(form, 'quickLostReason') || undefined } : undefined;
        await saveQuickUpdate(DEMO_AGENT.id, dealId, { note: field(form, 'note'), title: field(form, 'title'), dueDate: field(form, 'dueDate'), completeTaskId, dealChange, expectedStage });
        message = 'Update saved.'; break;
      }
      case 'schedule':
        await setNextAction(DEMO_AGENT.id, dealId, { title: field(form, 'title'), dueDate: field(form, 'dueDate') });
        message = 'Next action saved.'; break;
      case 'complete': {
        const taskId = field(form, 'taskId');
        if (!uuid.test(taskId)) throw new WorkflowError('invalid', 'Invalid task.');
        await completeNextAction(DEMO_AGENT.id, dealId, taskId);
        message = 'Action completed.'; break;
      }
      case 'stage': {
        const to = field(form, 'to') as Stage;
        if (!STAGES.includes(to)) throw new WorkflowError('invalid', 'Choose a valid stage.');
        await changeDealStage(DEMO_AGENT.id, dealId, { to, offerAmount: field(form, 'offerAmount') || undefined,
          contractAmount: field(form, 'contractAmount') || undefined, closingDate: field(form, 'closingDate') || undefined,
          lostReason: field(form, 'lostReason') || undefined });
        message = 'Stage updated.'; break;
      }
      default: throw new WorkflowError('invalid', 'Unknown action.');
    }
  } catch (error) {
    return { status: 'error', message: error instanceof WorkflowError ? error.message : 'Could not save. Check your connection and try again.' };
  }
  revalidatePath('/');
  revalidatePath('/pipeline');
  revalidatePath(`/deals/${dealId}`);
  revalidatePath('/manager');
  revalidatePath('/manager/pipeline');
  revalidatePath(`/manager/deals/${dealId}`);
  return { status: 'success', message };
}

export async function suggestDealNote(dealId: string, note: string): Promise<{ suggestion: NoteSuggestion; reviewedStage: Stage; reviewedTaskId: string | null; reviewedTaskTitle: string | null } | { error: string }> {
  if (typeof dealId !== 'string' || !uuid.test(dealId)) return { error: 'Invalid deal.' };
  if (!process.env.ANTHROPIC_API_KEY) return { error: 'AI suggestions are not configured. You can save manually.' };
  try {
    const text = requiredText(note, 'Note', 4000);
    const row = (await loadAgentDeals()).find((item) => item.id === dealId);
    if (!row) throw new WorkflowError('not_found', 'Deal not found.');
    requireActive(row.deal.stage);
    const history = (await getDealHistory(DEMO_AGENT.id, dealId, 6)).map(({ activity }) => ({ date: calendarDate(activity.createdAt, row.agent.timezone), type: activity.type, description: activity.description.slice(0, 500) }));
    return { reviewedStage: row.deal.stage, reviewedTaskId: row.nextTask?.id ?? null, reviewedTaskTitle: row.nextTask?.title ?? null, suggestion: await interpretNote({ note: text, stage: row.deal.stage, timezone: row.agent.timezone, today: calendarDate(new Date(), row.agent.timezone),
      pendingAction: row.nextTask ? { title: row.nextTask.title, dueDate: row.nextTask.dueDate } : null,
      offerAmount: row.deal.offerAmount, contractAmount: row.deal.contractAmount, closingDate: row.deal.closingDate, history }, process.env.ANTHROPIC_API_KEY, reserveAiRequest) };
  } catch (error) {
    return { error: error instanceof WorkflowError ? error.message : 'AI suggestion unavailable. Try again or save manually.' };
  }
}
