import { NextResponse, after } from 'next/server'
import {
  verifyMetaWebhookSignature,
  verifyTokenMatches,
} from '@/lib/whatsapp/webhook-signature'
import { readCappedBody } from '@/lib/whatsapp/webhook-body'
import { processWebhookEvent } from '@/lib/whatsapp/webhook-processor'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export const maxDuration = 60

/** Meta checks the address once, when it is entered in the app's settings. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const expected = process.env.META_WEBHOOK_VERIFY_TOKEN
  const challenge = params.get('hub.challenge')
  if (
    !expected ||
    !challenge ||
    params.get('hub.mode') !== 'subscribe' ||
    !verifyTokenMatches(expected, params.get('hub.verify_token') ?? '')
  ) {
    return NextResponse.json({ error: 'Verification failed' }, { status: 403 })
  }
  return new Response(challenge, { headers: { 'Content-Type': 'text/plain' } })
}

// POST - Receive messages
export async function POST(request: Request) {
  // Read raw body first so we can HMAC-verify the exact bytes Meta
  // signed. request.json() would re-encode and break the signature.
  const rawBody = await readCappedBody(request)
  if (rawBody === null) {
    console.warn('[webhook] rejected oversized payload')
    return NextResponse.json({ error: 'Payload too large' }, { status: 413 })
  }
  const signature = request.headers.get('x-hub-signature-256')

  const signer = verifyMetaWebhookSignature(rawBody, signature)
  if (!signer) {
    // 401 (not 200) — we want Meta's delivery dashboard to show failures
    // loudly if a misconfiguration causes signatures to stop matching,
    // rather than silently eating events.
    console.warn('[webhook] rejected request with invalid signature')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  try {
    JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Written down before the answer. Meta does not send an event again once it
  // got a 200, and the work below can be cut off; /api/jobs/webhooks picks up
  // what was left behind.
  const { data: event, error: saveError } = await supabaseAdmin()
    .from('webhook_events')
    .insert({ raw_body: rawBody, signature })
    .select('id')
    .single()
  if (saveError) {
    console.error('[webhook] could not store event:', saveError.message)
    return NextResponse.json({ error: 'Try again' }, { status: 503 })
  }

  // After the response, because Meta retries when the answer is slow.
  after(async () => {
    try {
      await processWebhookEvent(rawBody, signature!)
      await supabaseAdmin().from('webhook_events').delete().eq('id', event.id)
    } catch (error) {
      console.error('Error processing webhook:', error)
    }
  })

  return NextResponse.json({ status: 'received' }, { status: 200 })
}
