import { Workspace } from './components/workspace';

export default function Loading() {
  return <Workspace><section className="empty-panel" role="status"><span className="empty-symbol loading-symbol" aria-hidden="true">◷</span><h1>Loading your deals…</h1></section></Workspace>;
}
