import Link from 'next/link';
import type { ReactNode } from 'react';

export function Workspace({ active, children }: { active?: 'today' | 'pipeline'; children: ReactNode }) {
  return <>
    <header className="workspace-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="GoNoGo home"><span className="brand-mark" aria-hidden="true">G<span>.</span></span>GoNoGo<span className="brand-dot">.</span></Link>
        <nav className="workspace-nav" aria-label="Main navigation">
          <Link href="/" className={active === 'today' ? 'nav-active' : ''} aria-current={active === 'today' ? 'page' : undefined}><span className="nav-symbol" aria-hidden="true">◷</span>Today</Link>
          <Link href="/pipeline" className={active === 'pipeline' ? 'nav-active' : ''} aria-current={active === 'pipeline' ? 'page' : undefined}><span className="nav-symbol" aria-hidden="true">▤</span>Pipeline</Link>
        </nav>
        <div className="profile"><span className="avatar" aria-hidden="true">D</span><div><strong>Daniel</strong><small>Demo agent</small></div></div>
      </div>
    </header>
    <main className="workspace-main" id="main-content">{children}</main>
  </>;
}

export function Unavailable({ active }: { active?: 'today' | 'pipeline' }) {
  return <Workspace active={active}><section className="empty-panel" role="alert">
    <span className="empty-symbol" aria-hidden="true">!</span><h1>Can’t connect to your deals</h1>
    <p>Check the database connection and try again. No deal data has been changed.</p>
    <a className="button primary" href={active === 'pipeline' ? '/pipeline' : '/'}>Try again</a>
  </section></Workspace>;
}
