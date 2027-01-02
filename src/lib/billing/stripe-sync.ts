// Brings a business in line with what Stripe says right now. An event only
// says that something changed; what changed is always read from Stripe, so
// events that come twice, late or out of order do no harm.

import type Stripe from 'stripe';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { centsToMicros, isPlanId, PLANS, type PlanId } from './plans';
import { APP, idOf, type ConnectedStripe } from './stripe';

const db = () => supabaseAdmin();
const iso = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000).toISOString() : null;

const planOf = (subscription: Stripe.Subscription): PlanId | null => {
  const { metadata } = subscription.items.data[0]?.price ?? {};
  return metadata?.app === APP && isPlanId(metadata.plan) ? metadata.plan : null;
};

const STATUS: Partial<Record<Stripe.Subscription.Status, string>> = {
  trialing: 'active',
  active: 'active',
  past_due: 'past_due',
  unpaid: 'canceled',
  paused: 'canceled',
  canceled: 'canceled',
};

async function accountOf(customerId: string): Promise<string | null> {
  const { data, error } = await db()
    .from('subscriptions')
    .select('account_id')
    .eq('stripe_customer_id', customerId)
    .maybeSingle();
  if (error) throw error;
  return data?.account_id ?? null;
}

export async function syncSubscription(
  { stripe }: ConnectedStripe,
  accountId: string,
  customerId: string,
): Promise<void> {
  const { data: now, error } = await db()
    .from('subscriptions')
    .select('stripe_subscription_id, trial_ends_at, past_due_since')
    .eq('account_id', accountId)
    .single();
  if (error) throw error;

  const found = (await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 100 })).data
    .map((subscription) => ({ subscription, plan: planOf(subscription), status: STATUS[subscription.status] }))
    .filter((entry): entry is typeof entry & { plan: PlanId; status: string } =>
      Boolean(entry.plan && entry.status),
    )
    .sort((a, b) => b.subscription.created - a.subscription.created);
  const open = found.filter((entry) => entry.status !== 'canceled');
  if (open.length > 1) {
    console.error(
      `[billing] account ${accountId} has ${open.length} subscriptions:`,
      open.map((entry) => entry.subscription.id).join(', '),
    );
  }
  // With two, the better one counts.
  const current =
    open.sort((a, b) => PLANS[b.plan].cents - PLANS[a.plan].cents)[0] ??
    found.find((entry) => entry.subscription.id === now.stripe_subscription_id);
  // A plan we gave by hand stays when there is nothing at Stripe.
  if (!current) return;

  const { subscription, plan, status } = current;
  const periodEnd = subscription.items.data[0]?.current_period_end;
  const ended = status === 'canceled';
  const { error: updateError } = await db()
    .from('subscriptions')
    .update({
      plan,
      // Left before the trial was over: the rest of it stays theirs.
      status: ended && new Date(now.trial_ends_at) > new Date() ? 'trialing' : status,
      current_period_end: iso(periodEnd),
      cancel_at: ended
        ? null
        : iso(subscription.cancel_at ?? (subscription.cancel_at_period_end ? periodEnd : null)),
      past_due_since:
        status === 'past_due' ? (now.past_due_since ?? new Date().toISOString()) : null,
      stripe_subscription_id: ended ? null : subscription.id,
      updated_at: new Date().toISOString(),
    })
    .eq('account_id', accountId);
  if (updateError) throw updateError;
}

async function recordInvoice(
  { stripe }: ConnectedStripe,
  accountId: string,
  invoiceId: string,
): Promise<void> {
  const invoice = await stripe.invoices.retrieve(invoiceId, { expand: ['payments'] });
  const subscriptionId = idOf(invoice.parent?.subscription_details?.subscription);
  if (!subscriptionId || invoice.status !== 'paid' || invoice.amount_paid <= 0) return;
  const plan = planOf(await stripe.subscriptions.retrieve(subscriptionId));
  if (!plan) return;
  const paid = invoice.payments?.data.find((payment) => payment.status === 'paid');
  await savePayment({
    id: invoice.id!,
    account_id: accountId,
    kind: 'subscription',
    plan,
    amount_cents: invoice.amount_paid,
    live: invoice.livemode,
    stripe_payment_intent_id: idOf(paid?.payment.payment_intent),
    document_url: invoice.hosted_invoice_url,
    paid_at: iso(invoice.status_transitions.paid_at) ?? new Date().toISOString(),
  });
}

/** Adds a top-up to the balance once, and keeps the card when agreed. */
export async function creditTopup(
  { stripe }: ConnectedStripe,
  accountId: string,
  paymentIntentId: string,
): Promise<boolean> {
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId, {
    expand: ['payment_method', 'latest_charge'],
  });
  const { app, kind, auto_refill: autoRefill } = intent.metadata;
  if (app !== APP || kind !== 'topup' || intent.status !== 'succeeded') return false;

  const charge = intent.latest_charge as Stripe.Charge | null;
  await savePayment({
    id: intent.id,
    account_id: accountId,
    kind: 'topup',
    amount_cents: intent.amount_received,
    live: intent.livemode,
    stripe_payment_intent_id: intent.id,
    document_url: charge?.receipt_url ?? null,
    paid_at: iso(charge?.created) ?? new Date().toISOString(),
  });
  const { error } = await db().rpc('credit_wallet', {
    p_account_id: accountId,
    p_kind: 'topup',
    p_micros: centsToMicros(intent.amount_received),
    p_ref: intent.id,
  });
  if (error) throw error;

  const method = intent.payment_method as Stripe.PaymentMethod | null;
  if (autoRefill === 'true' && method) {
    const { error: cardError } = await db()
      .from('wallets')
      .update({
        auto_refill: true,
        stripe_payment_method_id: method.id,
        card_label: method.card
          ? `${method.card.brand} •••• ${method.card.last4}`
          : method.type,
      })
      .eq('account_id', accountId);
    if (cardError) throw cardError;
  }
  return true;
}

/** Money that went back leaves the balance it was added to. */
async function syncReturned(
  { stripe }: ConnectedStripe,
  paymentIntentId: string,
): Promise<void> {
  const { data: payment, error } = await db()
    .from('payments')
    .select('id, account_id, kind')
    .eq('stripe_payment_intent_id', paymentIntentId)
    .maybeSingle();
  if (error) throw error;
  if (!payment) return;

  const [refunds, disputes] = await Promise.all([
    stripe.refunds.list({ payment_intent: paymentIntentId, limit: 100 }),
    stripe.disputes.list({ payment_intent: paymentIntentId, limit: 100 }),
  ]);
  const returned = [
    ...refunds.data.map((refund) => ({
      id: refund.id,
      amount: refund.amount,
      undone: refund.status === 'failed' || refund.status === 'canceled',
    })),
    ...disputes.data
      // A question from the bank moves no money.
      .filter((dispute) => !dispute.status.startsWith('warning_'))
      .map((dispute) => ({
        id: dispute.id,
        amount: dispute.amount,
        undone: dispute.status === 'won' || dispute.status === 'prevented',
      })),
  ];
  const { error: updateError } = await db()
    .from('payments')
    .update({
      refunded_cents: returned.reduce((sum, r) => sum + (r.undone ? 0 : r.amount), 0),
    })
    .eq('id', payment.id);
  if (updateError) throw updateError;
  if (payment.kind !== 'topup' || !payment.account_id) return;

  for (const { id, amount, undone } of returned) {
    const taken = await db().from('wallet_entries').select('id').eq('ref', id).maybeSingle();
    if (taken.error) throw taken.error;
    if (undone && !taken.data) continue;
    for (const [ref, micros] of [
      [id, -centsToMicros(amount)],
      ...(undone ? [[`${id}:undone`, centsToMicros(amount)]] : []),
    ] as [string, number][]) {
      const { error: creditError } = await db().rpc('credit_wallet', {
        p_account_id: payment.account_id,
        p_kind: 'refund',
        p_micros: micros,
        p_ref: ref,
      });
      if (creditError) throw creditError;
    }
  }
}

async function savePayment(row: Record<string, unknown>): Promise<void> {
  const { error } = await db().from('payments').upsert(row, { onConflict: 'id' });
  if (error) throw error;
}

export async function handleStripeEvent(
  connected: ConnectedStripe,
  event: Stripe.Event,
): Promise<void> {
  const object = event.data.object as {
    id: string;
    customer?: string | { id: string } | null;
    payment_intent?: string | { id: string } | null;
  };

  if (event.type.startsWith('charge.') || event.type.startsWith('refund.')) {
    const intent = idOf(object.payment_intent);
    if (intent) await syncReturned(connected, intent);
    return;
  }

  // Customers of the other products on this Stripe account are not ours.
  const customerId = idOf(object.customer);
  const accountId = customerId ? await accountOf(customerId) : null;
  if (!customerId || !accountId) return;

  if (event.type === 'payment_intent.succeeded') {
    await creditTopup(connected, accountId, object.id);
  } else if (event.type === 'invoice.paid') {
    await recordInvoice(connected, accountId, object.id);
    await syncSubscription(connected, accountId, customerId);
  } else if (event.type.startsWith('customer.subscription.')) {
    await syncSubscription(connected, accountId, customerId);
  }
}
