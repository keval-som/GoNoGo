import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDealHistory, isTerminal, STAGE_LABELS } from '@gonogo/server';
import { DEMO_MANAGER, loadManagerDeals } from '@/lib/manager';
import { currency, dateLabel, PriorityTag, REASON_LABELS } from '../../../components/deal-display';
import { Unavailable, Workspace } from '../../../components/workspace';

export const dynamic = 'force-dynamic';

export default async function ManagerDeal({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let rows;
  try { rows = await loadManagerDeals(); } catch { return <Unavailable active="team" />; }
  const row = rows.find((item) => item.id === id);
  if (!row) notFound();
  let history;
  try { history = await getDealHistory(DEMO_MANAGER.id, id); } catch { return <Unavailable active="team" />; }
  const { deal, property, nextTask, attention, agent } = row;
  const dates = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: agent.timezone, timeZoneName: 'short' });
  return <Workspace active="team">
    <Link href="/manager/pipeline" className="back-link">← Team pipeline</Link>
    <div className="page-heading detail-heading"><div><p className="eyebrow">{STAGE_LABELS[deal.stage]} · {agent.name}</p><h1>{property.address}</h1><p>{property.city}, {property.state} {property.zip} · Read only</p></div></div>
    <div className="detail-layout manager-detail-layout">
      <div className="detail-main">
        {attention.reasons.length > 0 && <section className="detail-alert" aria-label="Attention reasons"><div className="tag-list">{attention.reasons.map((reason) => <PriorityTag key={reason} priority={attention.priority}>{REASON_LABELS[reason]}</PriorityTag>)}</div><p>{attention.idleDays} days since meaningful activity · {attention.stageDays} days in stage</p></section>}
        <section className="detail-panel"><h2>Next action</h2>{nextTask ? <><p className="manager-next-title">{nextTask.title}</p><p className={attention.reasons.includes('task_overdue') ? 'manager-overdue' : 'field-hint'}>Due {dateLabel(nextTask.dueDate)} · {agent.name}</p></> : <p className="field-hint">{isTerminal(deal.stage) ? 'No action required. This deal has ended.' : 'No next action scheduled.'}</p>}</section>
        <section className="detail-panel"><h2>Activity history</h2><ol className="activity-list">{history.length ? history.map(({ activity, author }) => {
          const metadata = activity.metadata ?? {};
          const details = [typeof metadata.offerAmount === 'string' && `Offer: ${currency(metadata.offerAmount)}`,
            typeof metadata.contractAmount === 'string' && `Contract: ${currency(metadata.contractAmount)}`,
            typeof metadata.closingDate === 'string' && `Closing: ${dateLabel(metadata.closingDate)}`,
            typeof metadata.dueDate === 'string' && `Due: ${dateLabel(metadata.dueDate)}`,
            typeof (metadata.lostReason ?? metadata.reason) === 'string' && `Reason: ${metadata.lostReason ?? metadata.reason}`].filter(Boolean);
          return <li key={activity.id}><span className="activity-dot"/><div><p>{activity.description.replaceAll('\u001a', '→')}</p>{details.length > 0 && <small className="history-values">{details.join(' · ')}</small>}<small>{author} · {dates.format(activity.createdAt)}</small></div></li>;
        }) : <li>No activity recorded.</li>}</ol></section>
      </div>
      <aside className="detail-side"><section className="detail-panel"><h2>Deal details</h2><dl className="details-list">
        <div><dt>Agent</dt><dd>{agent.name}</dd></div><div><dt>Seller</dt><dd>{deal.sellerName}</dd></div><div><dt>Stage</dt><dd>{STAGE_LABELS[deal.stage]}</dd></div>
        <div><dt>List price</dt><dd>{currency(property.listPrice)}</dd></div><div><dt>Offer</dt><dd>{deal.offerAmount ? currency(deal.offerAmount) : '—'}</dd></div><div><dt>Contract</dt><dd>{deal.contractAmount ? currency(deal.contractAmount) : '—'}</dd></div>
        {deal.closingDate && <div><dt>{deal.stage === 'closed' ? 'Closed' : 'Closing'}</dt><dd>{dateLabel(deal.closingDate)}</dd></div>}{deal.lostReason && <div><dt>Lost reason</dt><dd>{deal.lostReason}</dd></div>}
        <div><dt>Property</dt><dd>{property.beds} beds · {property.baths} baths · {property.sqft.toLocaleString('en-US')} sqft</dd></div>
      </dl></section></aside>
    </div>
  </Workspace>;
}
