import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { refuseJob } from '@/lib/jobs/authorize';
import { deliverBroadcast } from '@/lib/whatsapp/broadcast-delivery';

export const maxDuration = 60;

export async function POST(request: Request) {
  const refused = refuseJob(request);
  if (refused) return refused;
  const { id } = (await request.json().catch(() => ({}))) as { id?: unknown };
  if (typeof id !== 'string') {
    return NextResponse.json({ error: 'id is required' }, { status: 400 });
  }
  return NextResponse.json(await deliverBroadcast(supabaseAdmin(), id));
}
