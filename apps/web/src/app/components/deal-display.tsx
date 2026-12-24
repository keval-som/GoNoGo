import Link from 'next/link';
import { STAGE_LABELS, type AttentionReason, type Priority } from '@gonogo/server';
import type { AgentDeal } from '@/lib/agent';

export const REASON_LABELS: Record<AttentionReason, string> = {
  closing_missed: 'Closing date passed', closing_soon: 'Closing soon', task_overdue: 'Overdue action', task_today: 'Due today',
  no_next_action: 'No next action', stale: 'No recent activity', stuck: 'Stuck in stage', closing_this_week: 'Closing this week',
};

export function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
}

export function currency(value: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number(value));
}

export function PriorityTag({ priority, children }: { priority: Priority; children: React.ReactNode }) {
  return <span className={`priority-tag priority-${priority}`}><span className="status-dot" aria-hidden="true" />{children}</span>;
}

export function DealCard({ row, todayView = false, manager = false }: { row: AgentDeal; todayView?: boolean; manager?: boolean }) {
  const { deal, property, attention, nextTask } = row;
  const firstReason = attention.reasons[0];
  const title = todayView ? (firstReason === 'closing_missed' ? 'Confirm closing status' : nextTask?.title ?? (firstReason === 'closing_soon' ? 'Confirm closing readiness' : 'Set next action')) : property.address;
  const price = deal.contractAmount ? `Contract ${currency(deal.contractAmount)}` : deal.offerAmount ? `Offer ${currency(deal.offerAmount)}` : `List ${currency(property.listPrice)}`;
  return <Link href={`${manager ? '/manager' : ''}/deals/${deal.id}`} prefetch={false} className={`deal-card ${todayView ? 'action-card' : ''} ${attention.priority}`}>
    <div className="deal-card-top">
      {firstReason ? <PriorityTag priority={attention.priority}>{REASON_LABELS[firstReason]}</PriorityTag> : <span className="muted-tag">{deal.stage === 'closed' || deal.stage === 'lost' ? STAGE_LABELS[deal.stage] : 'On track'}</span>}
      <span className="card-arrow" aria-hidden="true">→</span>
    </div>
    <h3>{title}</h3>
    <p className="deal-location">{todayView ? `${property.address} · ${property.city}, ${property.state}` : `${property.city}, ${property.state} · ${price}`}</p>
    <div className="deal-card-meta">
      {manager && <span className="assigned-agent">{row.agent.name}</span>}
      {todayView && <span>{STAGE_LABELS[deal.stage]}</span>}
      {nextTask && <span className={attention.reasons.includes('task_overdue') ? 'overdue-text' : ''}>Due {dateLabel(nextTask.dueDate)}</span>}
      {deal.stage === 'under_contract' && deal.closingDate && <span>Closes {dateLabel(deal.closingDate)}</span>}
      {!todayView && nextTask && <span className="task-preview">{nextTask.title}</span>}
    </div>
    {todayView && attention.reasons.length > 1 && <p className="additional-reasons">{attention.reasons.slice(1).map((reason) => REASON_LABELS[reason]).join(' · ')}</p>}
  </Link>;
}
