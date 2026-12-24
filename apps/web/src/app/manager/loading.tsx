import { Workspace } from '../components/workspace';

export default function Loading() {
  return <Workspace active="manager"><section className="empty-panel" role="status"><span className="empty-symbol" aria-hidden="true">◷</span><h1>Loading team deals…</h1></section></Workspace>;
}
