import { loadAgentDeals } from '@/lib/agent';
import { TodayDashboard } from './components/today-dashboard';
import { Unavailable } from './components/workspace';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const now = new Date();
  let rows;
  try {
    rows = await loadAgentDeals(now);
  } catch {
    return <Unavailable active="today" />;
  }
  return <TodayDashboard rows={rows} now={now} />;
}
