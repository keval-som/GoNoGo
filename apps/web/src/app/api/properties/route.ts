import { listProperties } from '@gonogo/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return Response.json(await listProperties(), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Database unavailable' }, { status: 503 });
  }
}
