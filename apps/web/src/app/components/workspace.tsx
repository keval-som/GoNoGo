import Link from 'next/link';
import type { ReactNode } from 'react';

type View = 'today' | 'pipeline' | 'manager' | 'team';

export function Workspace({ active, children }: { active?: View; children: ReactNode }) {
  const manager = active === 'manager' || active === 'team';
  return <>
    <header className="workspace-header">
      <div className="header-inner">
        <Link href={manager ? '/manager' : '/'} className="brand" aria-label="GoNoGo home"><span className="brand-mark" aria-hidden="true">G<span>.</span></span>GoNoGo<span className="brand-dot">.</span></Link>
        <nav className="workspace-nav" aria-label="Main navigation">
          {manager ? <>
            <Link href="/manager" className={active === 'manager' ? 'nav-active' : ''} aria-current={active === 'manager' ? 'page' : undefined}><span className="nav-symbol" aria-hidden="true">◷</span>Overview</Link>
            <Link href="/manager/pipeline" className={active === 'team' ? 'nav-active' : ''} aria-current={active === 'team' ? 'page' : undefined}><span className="nav-symbol" aria-hidden="true">▤</span>Team deals</Link>
            <Link href="/"><span className="nav-symbol" aria-hidden="true">⇄</span>Agent view</Link>
          </> : <>
            <Link href="/" className={active === 'today' ? 'nav-active' : ''} aria-current={active === 'today' ? 'page' : undefined}><span className="nav-symbol" aria-hidden="true">◷</span>Today</Link>
            <Link href="/pipeline" className={active === 'pipeline' ? 'nav-active' : ''} aria-current={active === 'pipeline' ? 'page' : undefined}><span className="nav-symbol" aria-hidden="true">▤</span>Pipeline</Link>
            <Link href="/manager"><span className="nav-symbol" aria-hidden="true">⇄</span>Manager view</Link>
          </>}
        </nav>
        <div className="profile"><span className="avatar" aria-hidden="true">{manager ? 'P' : 'D'}</span><div><strong>{manager ? 'Priya' : 'Daniel'}</strong><small>{manager ? 'Demo manager' : 'Demo agent'}</small></div></div>
      </div>
    </header>
    <main className="workspace-main" id="main-content">{children}</main>
  </>;
}

export function Unavailable({ active }: { active?: View }) {
  return <Workspace active={active}><section className="empty-panel" role="alert">
    <span className="empty-symbol" aria-hidden="true">!</span><h1>Can’t connect to your deals</h1>
    <p>Check the database connection and try again. No deal data has been changed.</p>
    <a className="button primary" href={active === 'manager' ? '/manager' : active === 'team' ? '/manager/pipeline' : active === 'pipeline' ? '/pipeline' : '/'}>Try again</a>
  </section></Workspace>;
}
