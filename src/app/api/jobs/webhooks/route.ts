import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { JOB_BUDGET_MS, refuseJob } from '@/lib/jobs/authorize';
import { processWebhookEvent } from '@/lib/whatsapp/webhook-processor';

export const maxDuration = 60;

/** Handles events from Meta whose first attempt was cut off. */
export async function POST(request: Request) {
  const refused = refuseJob(request);
  if (refused) return refused;

  const admin = supabaseAdmin();
  const deadline = Date.now() + JOB_BUDGET_MS;
  let handled = 0;
  while (Date.now() < deadline) {
    const { data, error } = await admin.rpc('claim_webhook_events', { p_limit: 1 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const event = (data as { id: string; raw_body: string; signature: string }[])[0];
    if (!event) break;
    try {
      await processWebhookEvent(event.raw_body, event.signature);
      await admin.from('webhook_events').delete().eq('id', event.id);
      handled++;
    } catch (err) {
      console.error('[jobs/webhooks] failed again:', err);
    }
  }
  return NextResponse.json({ handled });
}
