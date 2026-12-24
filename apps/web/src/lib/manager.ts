import 'server-only';
import { listDealsForViewer } from '@gonogo/server';

export const DEMO_MANAGER = { id: '00000000-0000-4000-8000-000000000003', name: 'Priya', timezone: 'America/New_York' };
export const loadManagerDeals = (now = new Date()) => listDealsForViewer(DEMO_MANAGER.id, now);
