import Link from 'next/link';
import { summarizeToday, STAGE_LABELS, type Priority } from '@gonogo/server';
import { DEMO_AGENT, type AgentDeal } from '@/lib/agent';
import { DealCard } from './deal-display';
import { Workspace } from './workspace';

const groups: { priority: Priority; title: string; description: string }[] = [
  { priority: 'urgent', title: 'Do first', description: 'Closing deadlines and overdue actions' },
  { priority: 'important', title: 'Keep moving', description: 'Today’s follow-ups and deals that need a nudge' },
  { priority: 'upcoming', title: 'Coming up', description: 'Closings in the next seven days' },
];

export function TodayDashboard({ rows, now }: { rows: AgentDeal[]; now: Date }) {
  const summary = summarizeToday(rows);
  const date = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: rows[0]?.agent.timezone ?? DEMO_AGENT.timezone }).format(now);
  return <Workspace active="today">
    <div className="page-heading">
      <div><p className="eyebrow">{date}</p><h1>Today, Daniel<span className="heading-dot">.</span></h1><p>{summary.active} active deals in your pipeline</p></div>
      <Link href="/pipeline" className="button secondary desktop-action">View pipeline <span aria-hidden="true">→</span></Link>
    </div>
    <section className="daily-brief" aria-label="Today's overview">
      <div className="brief-main"><span className="brief-label"><span className="brief-dot" />Your daily brief</span><h2>{summary.needsAttention ? `${summary.needsAttention} ${summary.needsAttention === 1 ? 'deal needs' : 'deals need'} attention` : 'You’re all caught up'}</h2></div>
      <div className="brief-metrics">
        <div><span className="metric-number metric-urgent">{summary.urgent}</span><span>Urgent</span></div>
        <div><span className="metric-number">{summary.dueToday}</span><span>Tasks due today</span></div>
        <div><span className="metric-number">{summary.closingThisWeek}</span><span>Closing in 7 days</span></div>
      </div>
    </section>
    <div className="today-layout">
      <div className="attention-list">
        {groups.map((group) => {
          const items = rows.filter((row) => row.attention.priority === group.priority);
          if (!items.length) return null;
          const visible = group.priority === 'urgent' ? 3 : 2;
          return <section className="attention-group" key={group.priority} aria-label={group.title}>
            <div className="section-heading"><div><h2>{group.title} <span className={`section-count count-${group.priority}`}>{items.length}</span></h2><p>{group.description}</p></div></div>
            <div className="card-list">{items.slice(0, visible).map((row) => <DealCard row={row} todayView key={row.id} />)}</div>
            {items.length > visible && <details className="more-actions"><summary>{items.length - visible} more {group.priority === 'urgent' ? 'urgent deals' : 'deals'}</summary><div className="card-list">{items.slice(visible).map((row) => <DealCard row={row} todayView key={row.id} />)}</div></details>}
          </section>;
        })}
        {!summary.needsAttention && <section className="empty-panel"><span className="empty-symbol" aria-hidden="true">✓</span><h2>Nothing needs attention</h2><p>All active deals are on track. Review your pipeline for upcoming actions.</p><Link href="/pipeline" className="button primary">Open pipeline</Link></section>}
      </div>
      <aside className="today-aside">
        <section className="overview-panel"><h2>Pipeline snapshot</h2><p>Active deals by stage</p>
          {(['new_lead', 'evaluation', 'offer_negotiation', 'under_contract'] as const).map((stage) => {
            const count = rows.filter((row) => row.deal.stage === stage).length;
            return <div className="stage-overview" key={stage}><div><span>{STAGE_LABELS[stage]}</span><strong>{count}</strong></div><div className="progress-track"><span style={{ width: `${summary.active ? count / summary.active * 100 : 0}%` }} /></div></div>;
          })}
          <Link href="/pipeline" className="text-link">View all deals <span aria-hidden="true">→</span></Link>
        </section>
      </aside>
    </div>
  </Workspace>;
}
