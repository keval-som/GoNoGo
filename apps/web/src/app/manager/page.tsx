import Link from 'next/link';
import { isAtRisk, STAGE_LABELS, summarizeManagerPipeline } from '@gonogo/server';
import { DEMO_MANAGER, loadManagerDeals } from '@/lib/manager';
import { currency, DealCard } from '../components/deal-display';
import { Workspace, Unavailable } from '../components/workspace';

export const dynamic = 'force-dynamic';

export default async function Manager() {
  const now = new Date();
  let rows;
  try { rows = await loadManagerDeals(now); } catch { return <Unavailable active="manager" />; }
  const summary = summarizeManagerPipeline(rows);
  const risk = rows.filter(isAtRisk);
  const date = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: DEMO_MANAGER.timezone }).format(now);
  return <Workspace active="manager">
    <div className="page-heading"><div><p className="eyebrow">{date}</p><h1>Team overview<span className="heading-dot">.</span></h1><p>{summary.total} deals across {summary.agents.length} agents · Read-only view</p></div><Link href="/manager/pipeline" className="button secondary desktop-action">Team pipeline →</Link></div>
    <section className="daily-brief manager-brief" aria-label="Team pipeline overview">
      <div className="brief-main"><span className="brief-label"><span className="brief-dot" />Active pipeline value</span><h2>{currency(String(summary.activeValueCents / 100))}</h2><p>{summary.active} active deals · Nominal value, not projected revenue</p></div>
      <div className="brief-metrics">
        <div><span className="metric-number metric-urgent">{summary.urgent}</span><span>Urgent deals</span></div>
        <div><span className="metric-number">{summary.stuck}</span><span>Stuck in stage</span></div>
        <div><span className="metric-number">{summary.overdue}</span><span>Overdue tasks</span></div>
      </div>
    </section>
    <div className="manager-layout">
      <div className="manager-main">
        <section className="overview-panel manager-stage-panel"><div className="manager-section-heading"><div><h2>Pipeline by stage</h2><p>Deal count and nominal value</p></div><Link className="text-link" href="/manager/pipeline">All deals →</Link></div>
          <div className="stage-summary-list">{summary.stages.map((stage) => <Link key={stage.stage} href={`/manager/pipeline?stage=${stage.stage}`} className="stage-summary-row">
            <div className="stage-summary-top"><strong>{STAGE_LABELS[stage.stage]}</strong><span>{stage.count} {stage.count === 1 ? 'deal' : 'deals'}</span></div>
            <div className="progress-track"><span style={{ width: `${summary.total ? stage.count / summary.total * 100 : 0}%` }} /></div>
            <div className="stage-summary-bottom"><strong>{currency(String(stage.valueCents / 100))}</strong>{stage.stuck > 0 && <span className="stage-risk">{stage.stuck} stuck</span>}{stage.stage === 'lost' && <span>Last known value</span>}<span className="stage-link-arrow" aria-hidden="true">→</span></div>
          </Link>)}</div>
          <p className="value-explanation">List price for leads/evaluation, offer for negotiation, contract for under contract/closed. Lost is last known value. Closed and lost are excluded from active value.</p>
        </section>
        <section className="overview-panel"><div className="manager-section-heading"><div><h2>Agent workload</h2><p>Active deals by owner</p></div></div>
          {summary.agents.length ? <div className="agent-list">{summary.agents.map((agent) => <Link key={agent.id} href={`/manager/pipeline?agent=${agent.id}&filter=active`} className="agent-summary">
            <div className="agent-summary-top"><span className="avatar" aria-hidden="true">{agent.name.charAt(0)}</span><strong>{agent.name}</strong><span className="agent-active">{agent.active} active →</span></div>
            <div className="agent-summary-stats"><span><strong>{agent.urgent}</strong> urgent</span><span><strong>{agent.stuck}</strong> stuck</span><span><strong>{agent.overdue}</strong> overdue</span></div>
          </Link>)}</div> : <p>No assigned deals yet.</p>}
        </section>
      </div>
      <section className="manager-risk-panel"><div className="section-heading"><div><h2>Needs intervention <span className="section-count count-urgent">{summary.atRisk}</span></h2><p>Deadlines, stalled deals and missed follow-ups</p></div></div>
        {risk.length ? <><div className="card-list">{risk.slice(0, 3).map((row) => <DealCard key={row.id} row={row} manager todayView />)}</div><Link href="/manager/pipeline?filter=risk" className="button secondary manager-all-risk">View all {risk.length} at-risk deals →</Link></> : <section className="empty-panel"><h2>No intervention needed</h2><p>There are no active deals with risk flags.</p></section>}
      </section>
    </div>
  </Workspace>;
}
