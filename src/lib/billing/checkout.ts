import type Stripe from 'stripe';
import type { User } from '@supabase/supabase-js';
import type { AppLocale } from '@/i18n/locales';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { isPlatformAdmin } from '@/lib/platform/admins';
import { PLANS, overLimit, type Billing, type LimitedThing, type PlanId } from './plans';
import { APP, connectedStripe, type ConnectedStripe } from './stripe';
import { creditTopup, syncSubscription } from './stripe-sync';

export type PayProblem =
  | 'not_open'
  | 'already_subscribed'
  | 'not_subscribed'
  | 'over_limit'
  | 'card_refused';

export class PayError extends Error {
  constructor(
    readonly problem: PayProblem,
    readonly over: LimitedThing[] = [],
  ) {
    super(problem);
    this.name = 'PayError';
  }
}

/**
 * Stripe, when this person may pay. With a test key only the people who run
 * the product may: a test card would buy everybody else real messages.
 */
export async function stripeFor(user: User): Promise<ConnectedStripe> {
  const connected = await connectedStripe();
  if (!connected || !(connected.live || isPlatformAdmin(user))) throw new PayError('not_open');
  return connected;
}

export const canPay = (user: User): Promise<boolean> =>
  stripeFor(user).then(
    () => true,
    (err) => {
      if (err instanceof PayError) return false;
      throw err;
    },
  );

async function row(accountId: string) {
  const { data, error } = await supabaseAdmin()
    .from('subscriptions')
    .select('plan, status, trial_ends_at, stripe_customer_id, stripe_subscription_id, accounts(name)')
    .eq('account_id', accountId)
    .single();
  if (error) throw error;
  return data as unknown as {
    plan: PlanId;
    status: string;
    trial_ends_at: string;
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
    accounts: { name: string };
  };
}

export async function accountBilling(accountId: string): Promise<Billing> {
  const { data, error } = await supabaseAdmin().rpc('account_billing', {
    p_account_id: accountId,
  });
  if (error) throw error;
  return data as Billing;
}

async function customerOf(
  stripe: Stripe,
  accountId: string,
  email: string | undefined,
): Promise<string> {
  const { stripe_customer_id: known, accounts } = await row(accountId);
  if (known) return known;
  const customer = await stripe.customers.create(
    { name: accounts.name, email, metadata: { app: APP, account_id: accountId } },
    // Two clicks at once make one customer.
    { idempotencyKey: `${APP}:customer:${accountId}` },
  );
  const { error } = await supabaseAdmin()
    .from('subscriptions')
    .update({ stripe_customer_id: customer.id })
    .eq('account_id', accountId);
  if (error) throw error;
  return customer.id;
}

interface Buyer {
  accountId: string;
  user: User;
  siteUrl: string;
  locale: AppLocale;
}

/** The page where the business starts to pay for a plan. */
export async function subscribeUrl(
  { accountId, user, siteUrl }: Buyer,
  plan: PlanId,
): Promise<string> {
  const { stripe, connection } = await stripeFor(user);
  const now = await row(accountId);
  if (now.stripe_subscription_id) throw new PayError('already_subscribed');
  const over = overLimit((await accountBilling(accountId)).usage, plan);
  if (over.length > 0) throw new PayError('over_limit', over);

  const customer = await customerOf(stripe, accountId, user.email);
  // A page left open from before would buy a second subscription.
  const open = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 });
  await Promise.all(
    open.data
      .filter((session) => session.mode === 'subscription' && session.metadata?.app === APP)
      .map((session) => stripe.checkout.sessions.expire(session.id)),
  );

  // Stripe wants a trial to end at least two days ahead.
  const trialEnd = Math.floor(new Date(now.trial_ends_at).getTime() / 1000);
  const keepsTrial =
    now.status === 'trialing' && trialEnd > Date.now() / 1000 + 2 * 86_400 + 600;
  const metadata = { app: APP, account_id: accountId, plan };
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer,
    // Stripe's pages do not speak Hebrew; it picks what it has.
    locale: 'auto',
    line_items: [{ price: connection.prices[plan], quantity: 1 }],
    subscription_data: { metadata, ...(keepsTrial ? { trial_end: trialEnd } : {}) },
    payment_method_collection: 'always',
    metadata,
    success_url: `${siteUrl}/settings?tab=billing&paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/settings?tab=billing`,
  });
  return session.url!;
}

/** The page where money is added to the balance. */
export async function topupUrl(
  { accountId, user, siteUrl, locale }: Buyer,
  cents: number,
  autoRefill: boolean,
): Promise<string> {
  const { stripe } = await stripeFor(user);
  const customer = await customerOf(stripe, accountId, user.email);
  const metadata = {
    app: APP,
    account_id: accountId,
    kind: 'topup',
    auto_refill: String(autoRefill),
  };
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer,
    // Stripe's pages do not speak Hebrew; it picks what it has.
    locale: 'auto',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: cents,
          product_data: {
            name: locale === 'he' ? 'יתרת הודעות Sky CRM' : 'Sky CRM message balance',
          },
        },
      },
    ],
    payment_intent_data: {
      metadata,
      ...(autoRefill ? { setup_future_usage: 'off_session' as const } : {}),
    },
    invoice_creation: { enabled: true },
    metadata,
    success_url: `${siteUrl}/settings?tab=billing&paid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl}/settings?tab=billing`,
  });
  return session.url!;
}

/**
 * Called when the customer comes back from Stripe, so the page is right even
 * before the event arrives.
 */
export async function settleCheckout(accountId: string, sessionId: string): Promise<void> {
  const connected = await connectedStripe();
  if (!connected) return;
  const { stripe_customer_id: customer } = await row(accountId);
  const session = await connected.stripe.checkout.sessions.retrieve(sessionId);
  if (!customer || session.customer !== customer || session.status !== 'complete') return;
  if (session.mode === 'subscription') {
    await syncSubscription(connected, accountId, customer);
  } else if (typeof session.payment_intent === 'string') {
    await creditTopup(connected, accountId, session.payment_intent);
  }
}

async function paying(accountId: string) {
  const connected = await connectedStripe();
  const now = await row(accountId);
  if (!connected || !now.stripe_customer_id || !now.stripe_subscription_id) {
    throw new PayError('not_subscribed');
  }
  return {
    connected,
    plan: now.plan,
    customer: now.stripe_customer_id,
    subscription: now.stripe_subscription_id,
  };
}

/** A higher plan is paid for now. A lower one leaves credit for the next bill. */
export async function changePlan(accountId: string, plan: PlanId): Promise<void> {
  const { connected, customer, subscription, plan: current } = await paying(accountId);
  const over = overLimit((await accountBilling(accountId)).usage, plan);
  if (over.length > 0) throw new PayError('over_limit', over);
  const { stripe, connection } = connected;
  const item = (await stripe.subscriptions.retrieve(subscription)).items.data[0]!;
  const up = PLANS[plan].cents > PLANS[current].cents;
  try {
    await stripe.subscriptions.update(subscription, {
      items: [{ id: item.id, price: connection.prices[plan] }],
      proration_behavior: up ? 'always_invoice' : 'create_prorations',
      payment_behavior: 'error_if_incomplete',
      cancel_at_period_end: false,
    });
  } catch (err) {
    if ((err as Stripe.errors.StripeError).statusCode === 402) throw new PayError('card_refused');
    throw err;
  }
  await syncSubscription(connected, accountId, customer);
}

/** Ends the plan when the paid time is over, or takes that back. */
export async function setCanceled(accountId: string, canceled: boolean): Promise<void> {
  const { connected, customer, subscription } = await paying(accountId);
  await connected.stripe.subscriptions.update(subscription, { cancel_at_period_end: canceled });
  await syncSubscription(connected, accountId, customer);
}

/** Stripe's page for the card and the invoices. */
export async function portalUrl(accountId: string, siteUrl: string): Promise<string> {
  const connected = await connectedStripe();
  const { stripe_customer_id: customer } = await row(accountId);
  if (!connected || !customer) throw new PayError('not_subscribed');
  const session = await connected.stripe.billingPortal.sessions.create({
    customer,
    configuration: connected.connection.portalConfiguration,
    return_url: `${siteUrl}/settings?tab=billing`,
  });
  return session.url;
}

/** Charges saved cards of balances that ran low. */
export async function runRefills(): Promise<{ charged: number; failed: number }> {
  const connected = await connectedStripe();
  const result = { charged: 0, failed: 0 };
  if (!connected) return result;
  const { data, error } = await supabaseAdmin().rpc('claim_refills', { p_limit: 20 });
  if (error) throw error;
  for (const due of data ?? []) {
    try {
      const intent = await connected.stripe.paymentIntents.create(
        {
          amount: due.cents,
          currency: 'usd',
          customer: due.customer_id,
          payment_method: due.payment_method_id,
          off_session: true,
          confirm: true,
          description: 'Sky CRM message balance',
          metadata: { app: APP, account_id: due.account_id, kind: 'topup' },
        },
        { idempotencyKey: `${APP}:refill:${due.account_id}:${due.started_at}` },
      );
      if (await creditTopup(connected, due.account_id, intent.id)) result.charged++;
    } catch (err) {
      const status = (err as Stripe.errors.StripeError).statusCode;
      // Without an answer the charge may have gone through: the event tells.
      if (!status || status >= 500) {
        console.error('[billing] a refill got no answer:', due.account_id, err);
        continue;
      }
      result.failed++;
      const { error: saveError } = await supabaseAdmin()
        .from('wallets')
        .update({ refill_failed_at: new Date().toISOString() })
        .eq('account_id', due.account_id);
      if (saveError) throw saveError;
    }
  }
  return result;
}
