'use client';

import { useActionState, useState, useTransition } from 'react';
import type { NoteSuggestion } from '@gonogo/server';
import { saveDealAction, suggestDealNote, type ActionState } from '../actions';

export function QuickUpdateForm({ dealId, task, aiAvailable }: { dealId: string; task: { id: string; title: string } | null; aiAvailable: boolean }) {
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [completionId, setCompletionId] = useState<string | null>(null);
  const complete = task !== null && completionId === task.id;
  const [suggestion, setSuggestion] = useState<NoteSuggestion | null>(null);
  const [error, setError] = useState('');
  const [interpreting, startInterpretation] = useTransition();
  const [state, save, saving] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await saveDealAction(dealId, previous, form);
    if (result.status === 'success') {
      setNote(''); setTitle(''); setDueDate(''); setCompletionId(null); setSuggestion(null); setError('');
    }
    return result;
  }, { status: 'idle', message: '' } as ActionState);
  const busy = saving || interpreting;

  function suggest() {
    setError(''); setSuggestion(null);
    startInterpretation(async () => {
      try {
        const result = await suggestDealNote(dealId, note);
        if ('error' in result) setError(result.error);
        else setSuggestion(result.suggestion);
      } catch { setError('AI suggestion unavailable. You can still save manually.'); }
    });
  }

  return <form action={save} className="form-stack">
    <input type="hidden" name="intent" value="quick-update" />
    <label>What happened?<textarea name="note" rows={3} placeholder="e.g. Seller agreed to a viewing. Call tomorrow to confirm the time." value={note} onChange={(e) => { setNote(e.target.value); setSuggestion(null); setError(''); }} maxLength={4000} required readOnly={busy} /></label>
    {aiAvailable ? <><button type="button" className="button secondary" onClick={suggest} disabled={busy || !note.trim()}>{interpreting ? 'Interpreting note…' : 'Suggest next action with AI'}</button><p className="field-hint">Only the note, stage and current date are sent to AI. Use synthetic data only.</p></> : <p className="field-hint">AI suggestions are not configured. You can save an update manually.</p>}
    {error && <p role="alert" className="form-feedback error">{error}</p>}
    {suggestion && <div className="quick-suggestion form-stack" aria-live="polite">
      <strong>AI suggestion · Review first</strong>
      <p>{suggestion.summary}</p>
      {suggestion.nextAction ? <><p><strong>Next action:</strong> {suggestion.nextAction}<br /><strong>Due:</strong> {suggestion.dueDate ?? 'Choose a date'}</p>
        <button type="button" className="button secondary" disabled={busy} onClick={() => { setTitle(suggestion.nextAction ?? ''); setDueDate(suggestion.dueDate ?? ''); setSuggestion(null); }}>Use suggestion</button></> : <p className="field-hint">No clear next action found. Add one manually if needed.</p>}
    </div>}
    {task && <label className="quick-check"><input type="checkbox" name="completeTaskId" value={task.id} checked={complete} onChange={(e) => setCompletionId(e.target.checked ? task.id : null)} disabled={busy} /><span>Mark current action complete: {task.title}</span></label>}
    <label>Next action (optional)<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What should happen next?" maxLength={200} required={Boolean(dueDate)} readOnly={busy} /></label>
    <label>Due date<input name="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required={Boolean(title.trim())} readOnly={busy} /></label>
    <p className="field-hint">{title.trim() ? (task && !complete ? 'Saving will replace the current pending action.' : 'Saving will schedule this next action.') : complete ? 'The deal will have no pending action until you schedule one.' : 'Leave the action fields blank to save just the note.'}</p>
    <button type="submit" className="button primary" disabled={busy || !note.trim()}>{saving ? 'Saving…' : 'Save update'}</button>
    {state.message && <p role={state.status === 'error' ? 'alert' : 'status'} className={`form-feedback ${state.status}`}>{state.message}</p>}
  </form>;
}
