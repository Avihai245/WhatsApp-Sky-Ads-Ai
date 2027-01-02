import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { connectedStripe } from '@/lib/billing/stripe';
import { handleStripeEvent } from '@/lib/billing/stripe-sync';

export const maxDuration = 60;

/** Events from Stripe. An error is answered with 500, and Stripe tries again. */
export async function POST(request: Request) {
  const connected = await connectedStripe();
  if (!connected) return NextResponse.json({ error: 'not connected' }, { status: 503 });
  let event: Stripe.Event;
  try {
    event = connected.stripe.webhooks.constructEvent(
      await request.text(),
      request.headers.get('stripe-signature') ?? '',
      connected.connection.webhookSecret,
    );
  } catch {
    return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  }
  try {
    await handleStripeEvent(connected, event);
  } catch (err) {
    console.error(`[stripe] ${event.type} ${event.id} failed:`, err);
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
