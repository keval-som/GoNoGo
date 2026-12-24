'use server';

import { revalidatePath } from 'next/cache';
import { addDealNote, changeDealStage, completeNextAction, setNextAction, STAGES, WorkflowError, type Stage } from '@gonogo/server';
import { DEMO_AGENT } from '@/lib/agent';

export type ActionState = { status: 'idle' | 'success' | 'error'; message: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const field = (form: FormData, name: string) => { const value = form.get(name); return typeof value === 'string' ? value : ''; };

export async function saveDealAction(dealId: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  if (!uuid.test(dealId)) return { status: 'error', message: 'Invalid deal.' };
  const intent = field(form, 'intent');
  let message: string;
  try {
    switch (intent) {
      case 'note':
        await addDealNote(DEMO_AGENT.id, dealId, field(form, 'note'));
        message = 'Note saved.'; break;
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
  return { status: 'success', message };
}
