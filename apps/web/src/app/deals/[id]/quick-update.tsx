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
      setNote(''); setTitle(''); setDueDate(''); setCompletionId(null); setSuggestion(null); setReviewed(null); setDealDraft(null); setError('');
    }
    return result;
  }, { status: 'idle', message: '' } as ActionState);
  const busy = saving || interpreting;
  const staleSuggestion = reviewed !== null && (reviewed.stage !== deal.stage || reviewed.taskId !== (task?.id ?? null) || reviewed.taskTitle !== (task?.title ?? null));
  const endingDeal = dealDraft?.to === 'closed' || dealDraft?.to === 'lost';
  const stageOptions = [...(['offer_negotiation', 'under_contract'].includes(deal.stage) ? [{ value: deal.stage, label: 'Keep current stage (update terms)' }] : []), ...options];

  function actionChoice(action: NoteSuggestion['actions'][number], index: number) {
    const selected = title === action.title && dueDate === (action.dueDate ?? '');
    return <div className="copilot-choice form-stack" key={index}>
      {index === 0 && <h3>Recommended next action</h3>}
      <strong>{action.title}</strong><p>{action.reason}</p>
      <p className="field-hint">{action.dueDate ? `${action.dateBasis === 'stated' ? 'Stated deadline' : 'Suggested deadline'}: ${action.dueDate}` : 'Choose a date'}</p>
      <button type="button" className={`button ${index === 0 && !selected ? 'primary' : 'secondary'}`} disabled={busy || endingDeal || selected} onClick={() => { setTitle(action.title); setDueDate(action.dueDate ?? ''); }}>{selected ? 'Selected' : 'Use this action'}</button>
    </div>;
  }

  function clearReview() {
    if (reviewed) { setTitle(''); setDueDate(''); setCompletionId(null); setDealDraft(null); }
    setSuggestion(null); setReviewed(null); setDraftMessage(''); setCopyStatus(''); setError('');
  }

  function suggest() {
    clearReview();
    startInterpretation(async () => {
      try {
        const result = await suggestDealNote(dealId, note);
        if ('error' in result) setError(result.error);
        else {
          setSuggestion(result.suggestion);
          setReviewed({ stage: result.reviewedStage, taskId: result.reviewedTaskId, taskTitle: result.reviewedTaskTitle });
          setDraftMessage(result.suggestion.followUpDraft ?? '');
          if (result.suggestion.dealChange) reviewDealChange(result.suggestion.dealChange, result.reviewedStage);
        }
      } catch { setError('AI suggestion unavailable. You can still save manually.'); }
    });
  }

  function reviewDealChange(change: DealSuggestion, from = deal.stage) {
    setDealDraft({ ...change, from,
      offerAmount: change.offerAmount ?? (change.to === 'offer_negotiation' || (change.to === 'under_contract' && from === 'offer_negotiation') ? deal.offerAmount : null),
      contractAmount: change.contractAmount ?? (change.to === 'under_contract' ? deal.contractAmount : null),
      closingDate: change.closingDate ?? (change.to === 'under_contract' ? deal.closingDate : null) });
  }

  return <form action={save} className="form-stack">
    <input type="hidden" name="intent" value="quick-update" />
    <label>What happened?<textarea name="note" rows={3} placeholder="e.g. Seller accepted $185k. Signed contract received. Closing Jan 15. Need to confirm title search." value={note} onChange={(e) => { setNote(e.target.value); clearReview(); }} maxLength={4000} required readOnly={busy} /></label>
    {aiAvailable ? <><button type="button" className="button secondary" onClick={suggest} disabled={busy || !note.trim() || Boolean(suggestion && !staleSuggestion)}>{interpreting ? 'Analyzing deal…' : suggestion && !staleSuggestion ? 'Analysis ready' : 'Analyze update with AI'}</button><p className="field-hint">Synthetic data only. AI suggests changes; you choose what to save.</p></> : <p className="field-hint">AI suggestions are not configured. You can save an update manually.</p>}
    {error && <p role="alert" className="form-feedback error">{error}</p>}
    {suggestion && staleSuggestion && <p role="alert" className="form-feedback error">The deal or pending action changed. Analyze the note again before using suggestions.</p>}
    {dealDraft && !staleSuggestion && <div className="copilot-choice form-stack"><h3>Review deal stage and terms</h3><p>{dealDraft.reason}</p><p className="field-hint">AI filled these fields from your note. Edit or remove them before saving.</p>
      <input type="hidden" name="expectedStage" value={dealDraft.from} />
      <label>Stage<select name="quickStage" value={dealDraft.to} onChange={(e) => { const to = e.target.value as Stage; setDealDraft({ ...dealDraft, to, offerAmount: to === 'offer_negotiation' || (to === 'under_contract' && dealDraft.from === 'offer_negotiation') ? deal.offerAmount : null, contractAmount: to === 'under_contract' ? deal.contractAmount : null, closingDate: to === 'under_contract' ? deal.closingDate : null, lostReason: null }); }} disabled={busy}>{stageOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      {(dealDraft.to === 'offer_negotiation' || (dealDraft.to === 'under_contract' && dealDraft.from === 'offer_negotiation')) && <label>Offer amount ($)<input name="quickOffer" type="number" min="0.01" max="9999999999.99" step="0.01" value={dealDraft.offerAmount ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, offerAmount: e.target.value })} required readOnly={busy} /></label>}
      {dealDraft.to === 'under_contract' && <><label>Contract amount ($)<input name="quickContract" type="number" min="0.01" max="9999999999.99" step="0.01" value={dealDraft.contractAmount ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, contractAmount: e.target.value })} required readOnly={busy} /></label><label>Planned closing date<input name="quickClosing" type="date" value={dealDraft.closingDate ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, closingDate: e.target.value })} required readOnly={busy} /></label></>}
      {dealDraft.to === 'closed' && <label>Actual closing date<input name="quickClosing" type="date" max={today} value={dealDraft.closingDate ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, closingDate: e.target.value })} required readOnly={busy} /></label>}
      {dealDraft.to === 'lost' && <label>Reason for loss<textarea name="quickLostReason" rows={2} value={dealDraft.lostReason ?? ''} onChange={(e) => setDealDraft({ ...dealDraft, lostReason: e.target.value })} maxLength={1000} required readOnly={busy} /></label>}
      {endingDeal && <p className="field-hint">Ending this deal cancels any remaining pending task. Clear new-action fields before saving.</p>}
      <button type="button" className="button secondary" disabled={busy} onClick={() => setDealDraft(null)}>Remove deal change</button>
    </div>}
    {suggestion && !staleSuggestion && <div className="quick-suggestion form-stack" aria-live="polite">
      <strong>Deal copilot · Review suggestions</strong>
      <p className="field-hint">Editing the note clears the reviewed selections.</p>
      {suggestion.actions.length > 0 && actionChoice(suggestion.actions[0], 0)}
      {suggestion.actions.length > 1 && <details className="review-details"><summary>{suggestion.actions.length - 1} alternative actions</summary><div className="form-stack">{suggestion.actions.slice(1).map((action, i) => actionChoice(action, i + 1))}</div></details>}
      {(suggestion.developments.length > 0 || suggestion.blockers.length > 0) && <details className="review-details"><summary>What changed & blockers</summary>{suggestion.developments.length > 0 && <div><h3>What changed</h3><ul>{suggestion.developments.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}{suggestion.blockers.length > 0 && <div><h3>Blockers</h3><ul>{suggestion.blockers.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}</details>}
      {suggestion.completionEvidence && task && <div className="copilot-choice form-stack"><strong>Current action may be complete</strong><p>{suggestion.completionEvidence}</p><button type="button" className="button secondary" disabled={busy || complete} onClick={() => setCompletionId(task.id)}>{complete ? 'Selected for completion' : 'Select completion'}</button></div>}
      {suggestion.dealChange && !dealDraft && <button type="button" className="button secondary" disabled={busy} onClick={() => reviewDealChange(suggestion.dealChange!)}>Restore suggested stage and terms</button>}
      {!suggestion.developments.length && !suggestion.blockers.length && !suggestion.actions.length && !suggestion.completionEvidence && !suggestion.dealChange && <p>No clear update found. Add details manually.</p>}
    </div>}
    {draftMessage && !staleSuggestion && <details className="review-details"><summary>Follow-up message draft</summary><div className="form-stack"><p className="field-hint">Review the wording and intended send date before copying. Nothing is sent automatically.</p><label>Follow-up draft<textarea rows={4} value={draftMessage} maxLength={1500} onChange={(e) => { setDraftMessage(e.target.value); setCopyStatus(''); }} /></label><button type="button" className="button secondary" onClick={async () => { try { await navigator.clipboard.writeText(draftMessage); setCopyStatus('Copied. Review before sending.'); } catch { setCopyStatus('Copy manually from the text above.'); } }}>Copy message</button>{copyStatus && <p role="status" className="field-hint">{copyStatus}</p>}</div></details>}
    {task && <label className="quick-check"><input type="checkbox" name="completeTaskId" value={task.id} checked={complete} onChange={(e) => setCompletionId(e.target.checked ? task.id : null)} disabled={busy} /><span>Mark current action complete: {task.title}</span></label>}
    <label>Next action (optional)<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What should happen next?" maxLength={200} required={Boolean(dueDate)} readOnly={busy} /></label>
    <label>Due date<input name="dueDate" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required={Boolean(title.trim())} readOnly={busy} /></label>
    {(title || dueDate) && <button type="button" className="button secondary" disabled={busy} onClick={() => { setTitle(''); setDueDate(''); }}>Clear next action</button>}
    <p className="field-hint">{title.trim() ? (task && !complete ? 'Saving will replace the current pending action.' : 'Saving will schedule this next action.') : complete ? 'The deal will have no pending action until you schedule one.' : dealDraft ? 'Only the note and selected deal change will be saved.' : 'Leave the action fields blank to save just the note.'}</p>
    <div className={`quick-save-bar${note.trim() ? ' has-note' : ''}`}><button type="submit" className="button primary" disabled={busy || !note.trim() || staleSuggestion || (endingDeal && Boolean(title || dueDate))}>{saving ? 'Saving…' : 'Save reviewed update'}</button>
    {state.message && <p role={state.status === 'error' ? 'alert' : 'status'} className={`form-feedback ${state.status}`}>{state.message}</p>}</div>
  </form>;
}
