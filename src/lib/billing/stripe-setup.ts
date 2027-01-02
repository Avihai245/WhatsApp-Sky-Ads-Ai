import type Stripe from 'stripe';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { setPlatformSetting } from '@/lib/platform/settings';
import { PLAN_IDS, PLANS, type PlanId } from './plans';
import { APP, connectedStripe, idOf, newStripe, STRIPE_SETTING } from './stripe';

/** What the server acts on. An event only says what to read again. */
const EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'payment_intent.succeeded',
  'charge.refunded',
  'refund.updated',
  'refund.failed',
  'charge.dispute.created',
  'charge.dispute.closed',
];

export type StripeSetupProblem =
  | 'full_key'
  | 'not_a_key'
  | 'key_wrong'
  | 'missing_permissions'
  | 'other_account'
  | 'in_use';

export class StripeSetupError extends Error {
  constructor(
    readonly problem: StripeSetupProblem,
    readonly detail = '',
  ) {
    super(problem);
    this.name = 'StripeSetupError';
  }
}

/**
 * Connects the product to Stripe from one restricted key: tries it, makes
 * whatever is missing there, and only then keeps it.
 */
export async function connectStripe(key: string, siteUrl: string): Promise<void> {
  if (key.startsWith('sk_')) throw new StripeSetupError('full_key');
  if (!/^rk_(test|live)_/.test(key)) throw new StripeSetupError('not_a_key');
  const stripe = newStripe(key);
  await assertAllowed(stripe);
  await assertSameAccount(stripe);

  const prices = await makePrices(stripe);
  const portalConfiguration = await makePortal(stripe, siteUrl);
  const webhook = await stripe.webhookEndpoints.create({
    url: `${siteUrl}/api/stripe/webhook`,
    description: 'Sky CRM',
    enabled_events: EVENTS,
    metadata: { app: APP },
  });
  await setPlatformSetting(STRIPE_SETTING, {
    secretKey: key,
    webhookSecret: webhook.secret,
    webhookId: webhook.id,
    portalConfiguration,
    prices,
    connectedAt: new Date().toISOString(),
  });
  await removeWebhooks(stripe, webhook.id);
}

/** Not while somebody pays through it: we would not know when they stop. */
export async function disconnectStripe(): Promise<void> {
  const { count, error } = await supabaseAdmin()
    .from('subscriptions')
    .select('account_id', { count: 'exact', head: true })
    .not('stripe_subscription_id', 'is', null);
  if (error) throw error;
  if (count) throw new StripeSetupError('in_use');
  const connected = await connectedStripe();
  if (connected) await removeWebhooks(connected.stripe);
  await setPlatformSetting(STRIPE_SETTING, null);
}

/** Asks for something that is not there: only the permission is tried. */
async function assertAllowed(stripe: Stripe): Promise<void> {
  const tries: [string, () => Promise<unknown>][] = [
    ['Customers', () => stripe.customers.update('cus_none', {})],
    ['Subscriptions', () => stripe.subscriptions.update('sub_none', {})],
    ['Checkout Sessions', () => stripe.checkout.sessions.expire('cs_none')],
    ['Customer portal', () => stripe.billingPortal.configurations.update('bpc_none', {})],
    ['PaymentIntents', () => stripe.paymentIntents.update('pi_none', {})],
    ['Charges and Refunds', () => stripe.refunds.update('re_none', {})],
    ['Products', () => stripe.products.update('prod_none', {})],
    ['Prices', () => stripe.prices.update('price_none', {})],
    ['Webhook Endpoints', () => stripe.webhookEndpoints.update('we_none', {})],
    ['Invoices', () => stripe.invoices.list({ limit: 1 })],
    ['Payment Methods', () => stripe.paymentMethods.retrieve('pm_none')],
  ];
  const missing = (
    await Promise.all(
      tries.map(async ([name, attempt]) => {
        try {
          await attempt();
          return null;
        } catch (err) {
          const status = (err as Stripe.errors.StripeError).statusCode;
          if (status === 401) throw new StripeSetupError('key_wrong');
          if (!status) throw err;
          return status === 403 ? name : null;
        }
      }),
    )
  ).filter((name) => name !== null);
  if (missing.length > 0) {
    throw new StripeSetupError('missing_permissions', missing.join(', '));
  }
}

/** With a key of another account every saved card and subscription is lost. */
async function assertSameAccount(stripe: Stripe): Promise<void> {
  const { data, error } = await supabaseAdmin()
    .from('subscriptions')
    .select('stripe_customer_id')
    .not('stripe_customer_id', 'is', null)
    .order('stripe_subscription_id', { nullsFirst: false })
    .limit(1);
  if (error) throw error;
  const known = data?.[0]?.stripe_customer_id as string | undefined;
  if (!known) return;
  try {
    await stripe.customers.retrieve(known);
  } catch (err) {
    if ((err as Stripe.errors.StripeError).statusCode === 404) {
      throw new StripeSetupError('other_account');
    }
    throw err;
  }
}

/** A price that differs from ours is replaced. Whoever pays it goes on. */
async function makePrices(stripe: Stripe): Promise<Record<PlanId, string>> {
  const prices = {} as Record<PlanId, string>;
  const products = await stripe.products.list({ active: true, limit: 100 }).autoPagingToArray({ limit: 1000 });
  for (const plan of PLAN_IDS) {
    const metadata = { app: APP, plan };
    const lookupKey = `${APP}:${plan}:month`;
    const product =
      products.find((p) => p.metadata.app === APP && p.metadata.plan === plan) ??
      (await stripe.products.create({
        name: `Sky CRM ${plan[0]!.toUpperCase()}${plan.slice(1)}`,
        metadata,
      }));
    const existing = (await stripe.prices.list({ lookup_keys: [lookupKey], active: true })).data[0];
    const good =
      existing &&
      idOf(existing.product) === product.id &&
      existing.unit_amount === PLANS[plan].cents &&
      existing.currency === 'usd' &&
      existing.metadata.app === APP;
    prices[plan] = good
      ? existing.id
      : (
          await stripe.prices.create({
            product: product.id,
            currency: 'usd',
            unit_amount: PLANS[plan].cents,
            recurring: { interval: 'month' },
            lookup_key: lookupKey,
            transfer_lookup_key: true,
            metadata,
          })
        ).id;
  }
  return prices;
}

/** Where a customer replaces the card and finds invoices. Plans change here. */
async function makePortal(stripe: Stripe, siteUrl: string): Promise<string> {
  const params = {
    features: {
      customer_update: { enabled: true, allowed_updates: ['name', 'email', 'address', 'tax_id'] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: false },
      subscription_update: { enabled: false },
    },
    business_profile: {
      privacy_policy_url: `${siteUrl}/privacy`,
      terms_of_service_url: `${siteUrl}/terms`,
    },
    default_return_url: `${siteUrl}/settings?tab=billing`,
    metadata: { app: APP },
  } satisfies Stripe.BillingPortal.ConfigurationCreateParams;
  const ours = (
    await stripe.billingPortal.configurations.list({ active: true, limit: 100 })
  ).data.find((configuration) => configuration.metadata?.app === APP);
  return ours
    ? (await stripe.billingPortal.configurations.update(ours.id, params)).id
    : (await stripe.billingPortal.configurations.create(params)).id;
}

async function removeWebhooks(stripe: Stripe, keep?: string): Promise<void> {
  try {
    for (const endpoint of (await stripe.webhookEndpoints.list({ limit: 100 })).data) {
      if (endpoint.metadata.app === APP && endpoint.id !== keep) {
        await stripe.webhookEndpoints.del(endpoint.id);
      }
    }
  } catch (err) {
    // Its secret is gone, so what it sends is refused.
    console.warn('[stripe] an old webhook stayed:', err);
  }
}

