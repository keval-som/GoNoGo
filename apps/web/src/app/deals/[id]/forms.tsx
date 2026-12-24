'use client';

import { useActionState, useState } from 'react';
import { saveDealAction, type ActionState } from '../actions';

const initial: ActionState = { status: 'idle', message: '' };

function Feedback({ state }: { state: ActionState }) {
  return state.message ? <p role={state.status === 'error' ? 'alert' : 'status'} className={`form-feedback ${state.status}`}>{state.message}</p> : null;
}

export function NextActionForm({ dealId, task, today }: { dealId: string; task: { id: string; title: string; dueDate: string } | null; today: string }) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [due, setDue] = useState(task?.dueDate ?? today);
  const [state, action, pending] = useActionState(saveDealAction.bind(null, dealId), initial);
  const [completeState, complete, completing] = useActionState(saveDealAction.bind(null, dealId), initial);
  return <div className="form-stack">
    {!task && <p className="field-hint">Set a next action so this deal doesn’t slip.</p>}
    <form action={action} className="form-stack"><input type="hidden" name="intent" value="schedule" />
      <label>Next action<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Confirm inspection" maxLength={200} required /></label>
      <label>Due date<input name="dueDate" type="date" value={due} onChange={(e) => setDue(e.target.value)} required /></label>
      <button className="button primary" type="submit" disabled={pending || completing}>{pending ? 'Saving…' : task ? 'Save changes' : 'Set next action'}</button><Feedback state={state} />
    </form>
    {task && <form action={complete} className="form-stack"><input type="hidden" name="intent" value="complete" /><input type="hidden" name="taskId" value={task.id} />
      <button className="button secondary" type="submit" disabled={pending || completing}>{completing ? 'Completing…' : '✓ Mark complete'}</button><Feedback state={completeState} />
    </form>}
  </div>;
}

export function NoteForm({ dealId }: { dealId: string }) {
  const [note, setNote] = useState('');
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await saveDealAction(dealId, previous, form);
    if (result.status === 'success') setNote('');
    return result;
  }, initial);
  return <form action={action} className="form-stack"><input type="hidden" name="intent" value="note" />
    <label className="sr-only" htmlFor="note">Note</label><textarea id="note" name="note" rows={4} placeholder="What happened? What should happen next?" value={note} onChange={(e) => setNote(e.target.value)} maxLength={4000} required />
    <button className="button primary" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Add note'}</button><Feedback state={state} />
  </form>;
}

export function StageForm({ dealId, options, offer, contract, closingDate, today }: { dealId: string; options: { value: string; label: string }[]; offer: string | null; contract: string | null; closingDate: string | null; today: string }) {
  const [to, setTo] = useState('');
  const [state, action, pending] = useActionState(saveDealAction.bind(null, dealId), initial);
  return <form action={action} className="form-stack"><input type="hidden" name="intent" value="stage" />
    <label>Move to<select name="to" value={to} onChange={(e) => setTo(e.target.value)} required><option value="" disabled>Choose a stage</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
    {to === 'offer_negotiation' && <label>Offer amount ($)<input name="offerAmount" type="number" min="0.01" max="9999999999.99" step="0.01" defaultValue={offer ?? ''} required /></label>}
    {to === 'under_contract' && <><label>Contract amount ($)<input type="number" name="contractAmount" min="0.01" max="9999999999.99" step="0.01" defaultValue={contract ?? ''} required /></label><label>Planned closing date<input type="date" name="closingDate" defaultValue={closingDate ?? ''} required /></label></>}
    {to === 'closed' && <label>Actual closing date<input type="date" name="closingDate" defaultValue={today} max={today} required /></label>}
    {to === 'lost' && <label>Reason for loss<textarea name="lostReason" maxLength={1000} rows={3} required /></label>}
    {(to === 'closed' || to === 'lost') && <p className="field-hint">This ends the deal and cancels any pending action.</p>}
    <button type="submit" className={`button ${to === 'lost' ? 'danger' : 'primary'}`} disabled={pending || !to}>{pending ? 'Updating…' : 'Update stage'}</button><Feedback state={state} />
  </form>;
}
