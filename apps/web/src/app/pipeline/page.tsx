import Link from 'next/link';
import { STAGES, STAGE_LABELS } from '@gonogo/server';
import { loadAgentDeals } from '@/lib/agent';
import { DealCard } from '../components/deal-display';
import { Unavailable, Workspace } from '../components/workspace';

export const dynamic = 'force-dynamic';

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ q?: string | string[]; attention?: string | string[] }> }) {
  const query = await searchParams;
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
  const attentionOnly = query.attention === '1';
  let rows;
  try { rows = await loadAgentDeals(); } catch { return <Unavailable active="pipeline" />; }
  const matches = rows.filter((row) => (!attentionOnly || row.attention.priority !== 'normal') && (!q || `${row.property.address} ${row.property.city} ${row.property.state} ${row.deal.sellerName}`.toLowerCase().includes(q.toLowerCase())));
  const href = (attention: boolean) => `/pipeline?${new URLSearchParams({ ...(q ? { q } : {}), ...(attention ? { attention: '1' } : {}) })}`;
  return <Workspace active="pipeline">
    <div className="page-heading"><div><p className="eyebrow">Your deals</p><h1>Pipeline<span className="heading-dot">.</span></h1><p>{rows.length} deals across {STAGES.length} stages</p></div></div>
    <div className="pipeline-tools">
      <div className="filter-tabs" aria-label="Filter deals"><Link href={href(false)} aria-current={!attentionOnly ? 'true' : undefined} className={!attentionOnly ? 'selected' : ''}>All deals</Link><Link href={href(true)} aria-current={attentionOnly ? 'true' : undefined} className={attentionOnly ? 'selected' : ''}>Needs attention</Link></div>
      <form method="get" action="/pipeline" className="search-form"><label className="sr-only" htmlFor="search">Search address or seller</label><input id="search" name="q" defaultValue={q} placeholder="Search address or seller" maxLength={100} type="search" />{attentionOnly && <input type="hidden" name="attention" value="1" />}<button className="button secondary" type="submit">Search</button></form>
    </div>
    {matches.length === 0 ? <section className="empty-panel"><h2>No matching deals</h2><p>Try a different search or clear your filters.</p><Link href="/pipeline" className="button primary">Clear filters</Link></section> : <div className="pipeline-grid">
      {STAGES.map((stage) => {
        const items = matches.filter((row) => row.deal.stage === stage);
        if (!items.length && (q || attentionOnly)) return null;
        return <section className={`pipeline-stage stage-${stage}`} key={stage}><div className="pipeline-stage-heading"><h2>{STAGE_LABELS[stage]}</h2><span>{items.length}</span></div>
          {items.length ? <div className="card-list">{items.map((row) => <DealCard key={row.id} row={row} />)}</div> : <p className="stage-empty">No deals in this stage</p>}
        </section>;
      })}
    </div>}
  </Workspace>;
}
