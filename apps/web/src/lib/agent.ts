import 'server-only';
import { listDealsForViewer } from '@gonogo/server';

// Fixed synthetic persona until authentication is explicitly implemented.
export const DEMO_AGENT = { id: '00000000-0000-4000-8000-000000000001', name: 'Daniel', timezone: 'America/New_York' };
export type AgentDeal = Awaited<ReturnType<typeof listDealsForViewer>>[number];
export const loadAgentDeals = (now = new Date()) => listDealsForViewer(DEMO_AGENT.id, now);
