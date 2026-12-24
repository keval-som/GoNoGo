'use client';

import { useActionState, useState, useTransition } from 'react';
import type { DealSuggestion, NoteSuggestion, Stage } from '@gonogo/server';
import { saveDealAction, suggestDealNote, type ActionState } from '../actions';

type DealContext = { stage: Stage; offerAmount: string | null; contractAmount: string | null; closingDate: string | null };
type DealDraft = DealSuggestion & { from: Stage };
type StageOption = { value: Stage; label: string };

export function QuickUpdateForm({ dealId, task, aiAvailable, deal, options, today }: { dealId: string; task: { id: string; title: string } | null; aiAvailable: boolean; deal: DealContext; options: StageOption[]; today: string }) {
  const [note, setNote] = useState('');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [completionId, setCompletionId] = useState<string | null>(null);
  const complete = task !== null && completionId === task.id;
  const [suggestion, setSuggestion] = useState<NoteSuggestion | null>(null);
  const [reviewed, setReviewed] = useState<{ stage: Stage; taskId: string | null; taskTitle: string | null } | null>(null);
  const [dealDraft, setDealDraft] = useState<DealDraft | null>(null);
  const [draftMessage, setDraftMessage] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [error, setError] = useState('');
  const [interpreting, startInterpretation] = useTransition();
  const [state, save, saving] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await saveDealAction(dealId, previous, form);
    if (result.status === 'success') {
      setNote(''); setTitle(''); setDueDate(''); setCompletionId(null); setSuggestion(null); setDealDraft(null); setError('');
    }
    return result;
  }, { status: 'idle', message: '' } as ActionState);
  const busy = saving || interpreting;
  const staleSuggestion = reviewed !== null && (reviewed.stage !== deal.stage || reviewed.taskId !== (task?.id ?? null) || reviewed.taskTitle !== (task?.title ?? null));
  const endingDeal = dealDraft?.to === 'closed' || dealDraft?.to === 'lost';
  const stageOptions = [...(['offer_negotiation', 'under_contract'].includes(deal.stage) ? [{ value: deal.stage, label: 'Keep current stage (update terms)' }] : []), ...options];
  const stageLabel = (stage: Stage) => stageOptions.find((option) => option.value === stage)?.label ?? stage;

  function suggest() {
    setError(''); setSuggestion(null); setReviewed(null); setDraftMessage(''); setCopyStatus('');
    startInterpretation(async () => {
      try {
        const result = await suggestDealNote(dealId, note);
        if ('error' in result) setError(result.error);
        else { setSuggestion(result.suggestion); setReviewed({ stage: result.reviewedStage, taskId: result.reviewedTaskId, taskTitle: result.reviewedTaskTitle }); setDraftMessage(result.suggestion.followUpDraft ?? ''); }
      } catch { setError('AI suggestion unavailable. You can still save manually.'); }
    });
  }

  function reviewDealChange(change: DealSuggestion) {
    setDealDraft({ ...change, from: deal.stage,
      offerAmount: change.offerAmount ?? (change.to === 'offer_negotiation' ? deal.offerAmount : null),
      contractAmount: change.contractAmount ?? (change.to === 'under_contract' ? deal.contractAmount : null),
      closingDate: change.closingDate ?? (change.to === 'under_contract' ? deal.closingDate : null) });
  }

  return <form action={save} className="form-stack">
    <input type="hidden" name="intent" value="quick-update" />
    <label>What happened?<textarea name="note" rows={3} placeholder="e.g. Seller accepted $185k. Signed contract received. Closing Jan 15. Need to confirm title search." value={note} onChange={(e) => { setNote(e.target.value); setSuggestion(null); setDraftMessage(''); setCopyStatus(''); setError(''); }} maxLength={4000} required readOnly={busy} /></label>
    {aiAvailable ? <><button type="button" className="button secondary" onClick={suggest} disabled={busy || !note.trim()}>{interpreting ? 'Analyzing deal…' : 'Analyze update with AI'}</button><p className="field-hint">AI reviews your note, current terms, pending action and the last six activities. Synthetic data only.</p></> : <p className="field-hint">AI suggestions are not configured. You can save an update manually.</p>}
    {error && <p role="alert" className="form-feedback error">{error}</p>}
    {suggestion && staleSuggestion && <p role="alert" className="form-feedback error">The deal or pending action changed. Analyze the note again before using suggestions.</p>}
    {suggestion && !staleSuggestion && <div className="quick-suggestion form-stack" aria-live="polite">
      <strong>Deal copilot · Review suggestions</strong>
      {suggestion.developments.length > 0 && <div><h3>What changed</h3><ul>{suggestion.developments.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
      {suggestion.blockers.length > 0 && <div><h3>Blockers</h3><ul>{suggestion.blockers.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
      {suggestion.completionEvidence && task && <div className="copilot-choice form-stack"><strong>Current action may be complete</strong><p>{suggestion.completionEvidence}</p><button type="button" className="button secondary" disabled={busy || complete} onClick={() => setCompletionId(task.id)}>{complete ? 'Selected for completion' : 'Select completion'}</button></div>}
      {suggestion.actions.length > 0 && <div className="form-stack"><h3>Next action options</h3>{suggestion.actions.map((action, i) => <div className="copilot-choice form-stack" key={i}><strong>{action.title}</strong><p>{action.reason}</p><p className="field-hint">{action.dueDate ? `${action.dateBasis === 'stated' ? 'Stated deadline' : 'Suggested deadline'}: ${action.dueDate}` : 'Choose a date'}</p><button type="button" className="button secondary" disabled={busy || endingDeal} onClick={() => { setTitle(action.title); setDueDate(action.dueDate ?? ''); }}>{title === action.title && dueDate === (action.dueDate ?? '') ? 'Selected' : 'Use this action'}</button></div>)}</div>}
      {suggestion.dealChange && <div className="copilot-choice form-stack"><strong>{suggestion.dealChange.to === deal.stage ? 'Update deal terms' : `Move to ${stageLabel(suggestion.dealChange.to)}`}</strong><p>{suggestion.dealChange.reason}</p>{suggestion.dealChange.offerAmount && <p>Offer: ${suggestion.dealChange.offerAmount}</p>}{suggestion.dealChange.contractAmount && <p>Contract: ${suggestion.dealChange.contractAmount}</p>}{suggestion.dealChange.closingDate && <p>Closing: {suggestion.dealChange.closingDate}</p>}{suggestion.dealChange.lostReason && <p>Lost reason: {suggestion.dealChange.lostReason}</p>}<button type="button" className="button secondary" disabled={busy || Boolean(dealDraft)} onClick={() => reviewDealChange(suggestion.dealChange!)}>{dealDraft ? 'Selected for review' : 'Review deal change'}</button></div>}
      {!suggestion.developments.length && !suggestion.blockers.length && !suggestion.actions.length && !suggestion.completionEvidence && !suggestion.dealChange && <p>No clear update found. Add details manually.</p>}
    </div>}
    {draftMessage && <div className="copilot-choice form-stack"><label>Follow-up draft<textarea rows={4} value={draftMessage} maxLength={1500} onChange={(e) => { setDraftMessage(e.target.value); setCopyStatus(''); }} /></label><button type="button" className="button secondary" onClick={async () => { try { await navigator.clipboard.writeText(draftMessage); setCopyStatus('Copied. Review before sending.'); } catch { setCopyStatus('Copy manually from the text above.'); } }}>Copy message</button>{copyStatus && <p role="status" className="field-hint">{copyStatus}</p>}</div>}
    {dealDraft && <div className="copilot-choice form-stack"><h3>Review deal change before saving</h3>
      <input type="hidden" name="expectedStage" value={dealDraft.from} />
      <label>Stage<select name="quickStage" value={dealDraft.to} onChange={(e) => { const to = e.target.value as Stage; setDealDraft({ ...dealDraft, to, offerAmount: to === 'offer_negotiation' ? deal.offerAmount : null, contractAmount: to === 'under_contract' ? deal.contractAmount : null, closingDate: to === 'under_contract' ? deal.closingDate : null, lostReason: null }); }} disabled={busy}>{stageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      {dealDraft.to === 'offer_negotiation' && <label>Offer amount ($)<input name="quickOffer" type="number" min="0.01" max="9999999999.99" step="0.01" value={dealDraft.offerAmount ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, offerAmount: e.target.value })} required readOnly={busy} /></label>}
      {dealDraft.to === 'under_contract' && <><label>Contract amount ($)<input name="quickContract" type="number" min="0.01" max="9999999999.99" step="0.01" value={dealDraft.contractAmount ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, contractAmount: e.target.value })} required readOnly={busy} /></label><label>Planned closing date<input name="quickClosing" type="date" value={dealDraft.closingDate ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, closingDate: e.target.value })} required readOnly={busy} /></label></>}
      {dealDraft.to === 'closed' && <label>Actual closing date<input name="quickClosing" type="date" max={today} value={dealDraft.closingDate ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, closingDate: e.target.value })} required readOnly={busy} /></label>}
      {dealDraft.to === 'lost' && <label>Reason for loss<textarea name="quickLostReason" rows={2} value={dealDraft.lostReason ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, lostReason: e.target.value })} maxLength={1000} required readOnly={busy} /></label>}
      {endingDeal && <p className="field-hint">Ending this deal cancels any remaining pending task. Clear new-action fields before saving.</p>}
      <button type="button" className="button secondary" disabled={busy} onClick={() => setDealDraft(null)}>Remove deal change</button>
    </div>}
    {task && <label className="quick-check"><input type="checkbox" name="completeTaskId" value={task.id} checked={complete} onChange={(e) => setCompletionId(e.target.checked ? task.id : null)} disabled={busy} /><span>Mark current action complete: {task.title}</span></label>}
    <label>Next action (optional)<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What should happen next?" maxLength={200} required={Boolean(dueDate)} readOnly={busy} /></label>
    <label>Due date<input name="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required={Boolean(title.trim())} readOnly={busy} /></label>
    {(title || dueDate) && <button type="button" className="button secondary" disabled={busy} onClick={() => { setTitle(''); setDueDate(''); }}>Clear next action</button>}
    <p className="field-hint">{title.trim() ? (task && !complete ? 'Saving will replace the current pending action.' : 'Saving will schedule this next action.') : complete ? 'The deal will have no pending action until you schedule one.' : dealDraft ? 'Only the note and selected deal change will be saved.' : 'Leave the action fields blank to save just the note.'}</p>
    <button type="submit" className="button primary" disabled={busy || !note.trim() || (endingDeal && Boolean(title || dueDate))}>{saving ? 'Saving…' : 'Save reviewed update'}</button>
    {state.message && <p role={state.status === 'error' ? 'alert' : 'status'} className={`form-feedback ${state.status}`}>{state.message}</p>}
  </form>;
}
