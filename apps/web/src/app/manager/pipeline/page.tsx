import Link from 'next/link';
import { isAtRisk, isTerminal, STAGES, STAGE_LABELS, type Stage } from '@gonogo/server';
import { loadManagerDeals } from '@/lib/manager';
import { DealCard } from '../../components/deal-display';
import { Workspace, Unavailable } from '../../components/workspace';

export const dynamic = 'force-dynamic';

const FILTERS = ['all', 'active', 'risk', 'urgent', 'stuck'] as const;
type Filter = typeof FILTERS[number];

export default async function TeamPipeline({ searchParams }: { searchParams: Promise<{ stage?: string | string[]; agent?: string | string[]; filter?: string | string[] }> }) {
  const query = await searchParams;
  let rows;
  try { rows = await loadManagerDeals(); } catch { return <Unavailable active="team" />; }
  const agents = [...new Map(rows.map((row) => [row.agent.id, row.agent.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const stage = typeof query.stage === 'string' && STAGES.includes(query.stage as Stage) ? query.stage as Stage : '';
  const agent = typeof query.agent === 'string' && agents.some(([id]) => id === query.agent) ? query.agent : '';
  const filter = typeof query.filter === 'string' && FILTERS.includes(query.filter as Filter) ? query.filter as Filter : 'all';
  const matches = rows.filter((row) => (!stage || row.deal.stage === stage) && (!agent || row.agent.id === agent) && (
    filter === 'all' || (filter === 'active' && !isTerminal(row.deal.stage)) || (filter === 'risk' && isAtRisk(row)) ||
    (filter === 'urgent' && row.attention.priority === 'urgent') || (filter === 'stuck' && row.attention.reasons.includes('stuck'))
  ));
  return <Workspace active="team">
    <Link href="/manager" className="back-link">← Overview</Link>
    <div className="page-heading"><div><p className="eyebrow">Team · Read only</p><h1>Team pipeline<span className="heading-dot">.</span></h1><p>{matches.length} of {rows.length} deals</p></div></div>
    <form key={`${stage}:${agent}:${filter}`} method="get" action="/manager/pipeline" className="team-filter-form">
      <label>Stage<select name="stage" defaultValue={stage}><option value="">All stages</option>{STAGES.map((value) => <option value={value} key={value}>{STAGE_LABELS[value]}</option>)}</select></label>
      <label>Agent<select name="agent" defaultValue={agent}><option value="">All agents</option>{agents.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Status<select name="filter" defaultValue={filter}><option value="all">All deals</option><option value="active">Active deals</option><option value="risk">At risk</option><option value="urgent">Urgent</option><option value="stuck">Stuck in stage</option></select></label>
      <button type="submit" className="button primary">Apply filters</button><Link href="/manager/pipeline" className="button secondary">Clear</Link>
    </form>
    {matches.length ? <div className="pipeline-grid">{STAGES.map((value) => {
      const items = matches.filter((row) => row.deal.stage === value);
      if (!items.length) return null;
      return <section className={`pipeline-stage stage-${value}`} key={value}><div className="pipeline-stage-heading"><h2>{STAGE_LABELS[value]}</h2><span>{items.length}</span></div><div className="card-list">{items.map((row) => <DealCard key={row.id} row={row} manager />)}</div></section>;
    })}</div> : <section className="empty-panel"><h2>No matching deals</h2><p>Try another filter.</p><Link href="/manager/pipeline" className="button primary">Clear filters</Link></section>}
  </Workspace>;
}
