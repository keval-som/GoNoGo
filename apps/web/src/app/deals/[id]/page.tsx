import Link from 'next/link';
import { notFound } from 'next/navigation';
import { allowedTransitions, calendarDate, getDealHistory, isTerminal, STAGE_LABELS } from '@gonogo/server';
import { DEMO_AGENT, loadAgentDeals } from '@/lib/agent';
import { currency, dateLabel, PriorityTag, REASON_LABELS } from '../../components/deal-display';
import { Unavailable, Workspace } from '../../components/workspace';
import { NextActionForm, NoteForm, StageForm } from './forms';
import { QuickUpdateForm } from './quick-update';

export const dynamic = 'force-dynamic';

export default async function DealDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let rows;
  try { rows = await loadAgentDeals(); } catch { return <Unavailable active="pipeline" />; }
  const row = rows.find((item) => item.id === id);
  if (!row) notFound();
  let history;
  try { history = await getDealHistory(DEMO_AGENT.id, id); } catch { return <Unavailable active="pipeline" />; }
  const { deal, property, nextTask, attention } = row;
  const today = calendarDate(new Date(), row.agent.timezone);
  const terminal = isTerminal(deal.stage);
  const dates = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: row.agent.timezone, timeZoneName: 'short' });
  return <Workspace active="pipeline">
    <Link href="/pipeline" className="back-link">← Pipeline</Link>
    <div className="page-heading detail-heading"><div><p className="eyebrow">{STAGE_LABELS[deal.stage]}</p><h1>{property.address}</h1><p>{property.city}, {property.state} {property.zip} · {property.propertyType}</p></div></div>
    <div className="detail-layout">
      <div className="detail-main">
        {attention.reasons.length > 0 && <section className="detail-alert" aria-label="Attention reasons"><div className="tag-list">{attention.reasons.map((reason) => <PriorityTag key={reason} priority={attention.priority}>{REASON_LABELS[reason]}</PriorityTag>)}</div><p>{attention.idleDays} {attention.idleDays === 1 ? 'day' : 'days'} since meaningful activity · {attention.stageDays} {attention.stageDays === 1 ? 'day' : 'days'} in stage</p></section>}
        {!terminal && <section className="detail-panel quick-update-panel"><h2>Quick Update</h2><QuickUpdateForm dealId={id} task={nextTask ? { id: nextTask.id, title: nextTask.title } : null} aiAvailable={Boolean(process.env.ANTHROPIC_API_KEY)} deal={{ stage: deal.stage, offerAmount: deal.offerAmount, contractAmount: deal.contractAmount, closingDate: deal.closingDate }} options={allowedTransitions(deal.stage).map((stage) => ({ value: stage, label: STAGE_LABELS[stage] }))} today={today} /></section>}
        {!terminal && <section className="detail-panel next-action-panel"><h2>Next action</h2><NextActionForm key={`${nextTask?.id ?? 'empty'}-${nextTask?.title ?? ''}-${nextTask?.dueDate ?? ''}`} dealId={id} task={nextTask ? { id: nextTask.id, title: nextTask.title, dueDate: nextTask.dueDate } : null} today={today} /></section>}
        {!terminal && <section className="detail-panel move-panel"><h2>Move deal</h2><StageForm key={deal.stage} dealId={id} options={allowedTransitions(deal.stage).map((stage) => ({ value: stage, label: STAGE_LABELS[stage] }))} offer={deal.offerAmount} contract={deal.contractAmount} closingDate={deal.closingDate} today={today} /></section>}
        {terminal && <section className="detail-panel notes-panel"><h2>Add a note</h2><NoteForm dealId={id} /></section>}
        <section className="detail-panel history-panel"><h2>Activity history</h2><ol className="activity-list">{history.length ? history.map(({ activity, author }) => <li key={activity.id}><span className="activity-dot" /><div><p>{activity.description.replaceAll('\u001a', '→')}</p><small>{author} · {dates.format(activity.createdAt)}</small></div></li>) : <li>No activity recorded.</li>}</ol></section>
      </div>
      <aside className="detail-side">
        <section className="detail-panel deal-info-panel"><h2>Deal details</h2><dl className="details-list"><div><dt>Seller</dt><dd>{deal.sellerName}</dd></div><div><dt>Stage</dt><dd>{STAGE_LABELS[deal.stage]}</dd></div><div><dt>List price</dt><dd>{currency(property.listPrice)}</dd></div><div><dt>Offer</dt><dd>{deal.offerAmount ? currency(deal.offerAmount) : '—'}</dd></div><div><dt>Contract</dt><dd>{deal.contractAmount ? currency(deal.contractAmount) : '—'}</dd></div>{deal.closingDate && <div><dt>{deal.stage === 'closed' ? 'Closed' : 'Closing'}</dt><dd>{dateLabel(deal.closingDate)}</dd></div>}{deal.lostReason && <div><dt>Lost reason</dt><dd>{deal.lostReason}</dd></div>}<div><dt>Property</dt><dd>{property.beds} beds · {property.baths} baths · {property.sqft.toLocaleString('en-US')} sqft</dd></div></dl></section>
      </aside>
    </div>
  </Workspace>;
}
