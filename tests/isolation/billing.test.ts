// Plans, limits, and charging for messages, against the real database.
// Stripe is a stand-in that only answers what the code reads.

import { randomUUID } from 'node:crypto';
import type Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertCanSend,
  hasContactRoom,
  planIncludes,
  recordOutcome,
  recordSent,
} from '@/lib/billing/messages';
import { MARKETING_VOLUME, MESSAGE_FEES, PLANS, type Billing } from '@/lib/billing/plans';
import { APP, type ConnectedStripe } from '@/lib/billing/stripe';
import { handleStripeEvent } from '@/lib/billing/stripe-sync';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

let business: Business;
let other: Business;

beforeAll(async () => {
  [business, other] = await Promise.all([createBusiness('bill'), createBusiness('bill2')]);
});
afterAll(async () => {
  await Promise.all([deleteBusiness(business), deleteBusiness(other)]);
});

const setPlan = async (values: Record<string, unknown>) => {
  const { error } = await admin
    .from('subscriptions')
    .update({ status: 'active', past_due_since: null, suspended_at: null, ...values })
    .eq('account_id', business.accountId);
  if (error) throw error;
};
const setWallet = async (values: Record<string, unknown>) => {
  const { error } = await admin.from('wallets').update(values).eq('account_id', business.accountId);
  if (error) throw error;
};
const wallet = async () =>
  (
    await admin
      .from('wallets')
      .select('balance_micros, held_micros')
      .eq('account_id', business.accountId)
      .single()
  ).data;

describe('published prices', () => {
  it('match what the database enforces', async () => {
    const [plans, fees] = await Promise.all([
      admin.from('plans').select('*'),
      admin.from('message_fees').select('*'),
    ]);
    expect(
      Object.fromEntries(
        plans.data!.map((p) => [
          p.id,
          {
            cents: p.price_cents,
            members: p.max_members,
            contacts: p.max_contacts,
            automations: p.max_automations,
            flows: p.flows,
            ai: p.ai,
            api: p.api,
          },
        ]),
      ),
    ).toEqual(PLANS);
    expect(Object.fromEntries(fees.data!.map((f) => [f.kind, f.micros]))).toEqual(MESSAGE_FEES);
    const marketing = fees.data!.find((f) => f.kind === 'marketing');
    expect({ above: marketing.volume_above, micros: marketing.volume_micros }).toEqual(MARKETING_VOLUME);
  });
});

describe('a new business', () => {
  it('starts with a 14-day Pro trial and a dollar', async () => {
    const email = `trial-${randomUUID()}@isolation.test`;
    const { data } = await admin.auth.admin.createUser({ email, password: 'x'.repeat(12), email_confirm: true });
    const { data: profile } = await admin
      .from('profiles')
      .select('account_id')
      .eq('user_id', data.user!.id)
      .single();
    const { data: billing } = await admin.rpc('account_billing', { p_account_id: profile!.account_id });
    const b = billing as Billing;
    expect(b).toMatchObject({ plan: 'pro', state: 'trial', paying: false, availableMicros: 1_000_000 });
    expect(Math.round((Date.parse(b.trialEndsAt) - Date.now()) / 86_400_000)).toBe(14);
    await admin.from('accounts').delete().eq('id', profile!.account_id);
    await admin.auth.admin.deleteUser(data.user!.id);
  });
});

describe('who may send', () => {
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const longAgo = new Date(Date.now() - 8 * 86_400_000).toISOString();
  afterAll(async () => {
    await setPlan({});
    await setWallet({ balance_micros: 1_000_000, held_micros: 0 });
  });

  it.each([
    ['a running trial', { status: 'trialing' }, 1, null],
    ['a trial that ended', { status: 'trialing', trial_ends_at: past }, 1, 'plan'],
    ['a payment that failed yesterday', { status: 'past_due', past_due_since: past }, 1, null],
    ['a payment that failed 8 days ago', { status: 'past_due', past_due_since: longAgo }, 1, 'plan'],
    ['a canceled plan', { status: 'canceled' }, 1, 'plan'],
    ['a suspended business', { suspended_at: past }, 1, 'suspended'],
    ['an empty balance', {}, 0, 'balance'],
  ])('%s', async (_name, plan, balance, reason) => {
    await setPlan(plan);
    await setWallet({ balance_micros: balance, held_micros: 0 });
    const sending = assertCanSend(business.accountId);
    if (reason) await expect(sending).rejects.toMatchObject({ reason });
    else await expect(sending).resolves.toBeUndefined();
    expect(await planIncludes(business.accountId, 'ai')).toBe(reason === null || reason === 'balance');
  });
});

describe('charging for a message', () => {
  let wamid: string;
  beforeEach(async () => {
    wamid = `wamid.${randomUUID()}`;
    await setWallet({ balance_micros: 1_000_000, held_micros: 0 });
  });

  it('holds the fee, and takes it once when the message is delivered', async () => {
    await recordSent(business.accountId, wamid, 'marketing');
    await recordSent(business.accountId, wamid, 'marketing');
    expect(await wallet()).toEqual({ balance_micros: 1_000_000, held_micros: 20_000 });
    await Promise.all(
      ['sent', 'delivered', 'delivered', 'read'].map((status) =>
        recordOutcome(business.accountId, wamid, status),
      ),
    );
    expect(await wallet()).toEqual({ balance_micros: 980_000, held_micros: 0 });
  });

  it('takes less for marketing messages above 5,000 in a month, and starts over the next month', async () => {
    const month = `${new Date().toISOString().slice(0, 7)}-01`;
    const deliver = async (count: number, of = month) => {
      await setWallet({ balance_micros: 1_000_000, marketing_month: of, marketing_count: count });
      const id = `wamid.${randomUUID()}`;
      await recordSent(business.accountId, id, 'marketing');
      await recordOutcome(business.accountId, id, 'delivered');
      const { data } = await admin.from('message_charges').select('fee_micros').eq('wamid', id).single();
      expect(await wallet()).toEqual({ balance_micros: 1_000_000 - data!.fee_micros, held_micros: 0 });
      return data!.fee_micros;
    };
    expect(await deliver(4_999)).toBe(20_000);
    expect(await deliver(5_000)).toBe(15_000);
    expect(await deliver(9_000, '2026-01-01')).toBe(20_000);
  });

  it('charges when the delivery report comes before our own record', async () => {
    await recordOutcome(business.accountId, wamid, 'delivered');
    expect(await wallet()).toEqual({ balance_micros: 1_000_000, held_micros: 0 });
    await recordSent(business.accountId, wamid, 'reply');
    expect(await wallet()).toEqual({ balance_micros: 994_000, held_micros: 0 });
  });

  it('gives the fee back when the message fails', async () => {
    await recordSent(business.accountId, wamid, 'utility');
    await recordOutcome(business.accountId, wamid, 'failed');
    await recordOutcome(business.accountId, wamid, 'failed');
    expect(await wallet()).toEqual({ balance_micros: 1_000_000, held_micros: 0 });
  });

  it('never charges another business for it', async () => {
    await recordSent(business.accountId, wamid, 'reply');
    await recordOutcome(other.accountId, wamid, 'delivered');
    expect(await wallet()).toEqual({ balance_micros: 1_000_000, held_micros: 6_000 });
  });

  it('counts many at once', async () => {
    const ids = Array.from({ length: 40 }, () => `wamid.${randomUUID()}`);
    await Promise.all(
      ids.flatMap((id) => [
        recordSent(business.accountId, id, 'reply'),
        recordOutcome(business.accountId, id, 'delivered'),
      ]),
    );
    expect(await wallet()).toEqual({ balance_micros: 1_000_000 - 40 * 6_000, held_micros: 0 });
  });
});

describe('limits of the plan', () => {
  const owned = () => ({ account_id: business.accountId, user_id: business.userId });
  afterAll(() => setPlan({ plan: 'business' }));

  it('stops a third active automation above Starter, not a draft', async () => {
    await admin.from('automations').update({ is_active: false }).eq('account_id', business.accountId);
    await setPlan({ plan: 'starter' });
    const add = (is_active: boolean) =>
      business.client
        .from('automations')
        .insert({ ...owned(), name: 'limit', trigger_type: 'new_message_received', is_active })
        .select('id')
        .single();
    for (let i = 0; i < 3; i++) expect((await add(true)).error).toBeNull();
    expect((await add(true)).error?.message).toContain('plan_limit:automations');
    const draft = await add(false);
    expect(draft.error).toBeNull();
    const turnedOn = await business.client
      .from('automations')
      .update({ is_active: true })
      .eq('id', draft.data!.id);
    expect(turnedOn.error?.message).toContain('plan_limit:automations');
  });

  it('keeps flows, API keys and webhooks to their plans', async () => {
    await setPlan({ plan: 'starter' });
    const flow = await business.client
      .from('flows')
      .insert({ ...owned(), name: 'limit', trigger_type: 'manual', status: 'active' });
    expect(flow.error?.message).toContain('plan_limit:flows');
    await setPlan({ plan: 'pro' });
    const key = await business.client.from('api_keys').insert({
      account_id: business.accountId,
      created_by: business.userId,
      name: 'limit',
      key_prefix: 'x',
      key_hash: randomUUID(),
      scopes: [],
    });
    expect(key.error?.message).toContain('plan_limit:api');
    expect(await planIncludes(business.accountId, 'api')).toBe(false);
  });

  it('counts open invitations as team members', async () => {
    await setPlan({ plan: 'starter' });
    const invited = await business.client.from('account_invitations').insert({
      account_id: business.accountId,
      created_by_user_id: business.userId,
      token_hash: randomUUID(),
      role: 'agent',
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(invited.error?.message).toContain('plan_limit:members');
  });

  it('stops contacts people add, and still saves customers who write in', async () => {
    await setPlan({ plan: 'starter' });
    const rows = Array.from({ length: 999 }, (_, i) => ({
      ...owned(),
      phone: `19990${String(i).padStart(6, '0')}`,
    }));
    expect((await business.client.from('contacts').insert(rows)).error).toBeNull();
    expect(await hasContactRoom(business.accountId)).toBe(false);
    const extra = { ...owned(), phone: '19991000000' };
    const refused = await business.client.from('contacts').insert(extra);
    expect(refused.error?.message).toContain('plan_limit:contacts');
    expect((await admin.from('contacts').insert(extra)).error).toBeNull();
  });

  it('lets nobody change a plan or a balance from the browser', async () => {
    const tries = await Promise.all([
      business.client.from('subscriptions').update({ plan: 'business' }).eq('account_id', business.accountId),
      business.client.from('wallets').update({ balance_micros: 1e12 }).eq('account_id', business.accountId),
      business.client.from('subscriptions').select('stripe_customer_id'),
      business.client.rpc('credit_wallet', {
        p_account_id: business.accountId,
        p_kind: 'topup',
        p_micros: 1e12,
        p_ref: randomUUID(),
      }),
      business.client.rpc('account_billing', { p_account_id: other.accountId }),
    ]);
    for (const { error } of tries) expect(error?.code).toBe('42501');
  });
});

describe('events from Stripe', () => {
  const customer = () => `cus_${business.marker}`;
  const price = (plan: string, app = APP) => ({ metadata: { app, plan } });
  const subscription = (id: string, plan: string, status: string, extra = {}) => ({
    id,
    status,
    created: 1,
    cancel_at_period_end: false,
    items: { data: [{ price: price(plan), current_period_end: 2_000_000_000 }] },
    ...extra,
  });
  let subscriptions: unknown[] = [];
  let intent: Record<string, unknown> = {};
  let refunds: unknown[] = [];
  const connected = {
    live: false,
    stripe: {
      subscriptions: { list: async () => ({ data: subscriptions }) },
      paymentIntents: { retrieve: async () => intent },
      refunds: { list: async () => ({ data: refunds }) },
      disputes: { list: async () => ({ data: [] }) },
    },
  } as unknown as ConnectedStripe;
  const event = (type: string, object: Record<string, unknown>) =>
    handleStripeEvent(connected, { type, data: { object } } as unknown as Stripe.Event);
  const current = async () =>
    (
      await admin
        .from('subscriptions')
        .select('plan, status, stripe_subscription_id, past_due_since, cancel_at')
        .eq('account_id', business.accountId)
        .single()
    ).data!;
  const changed = () => event('customer.subscription.updated', { id: 'sub', customer: customer() });

  it('follows the subscription through its life', async () => {
    await setPlan({ plan: 'pro', status: 'trialing', trial_ends_at: new Date(0).toISOString() });
    subscriptions = [subscription('sub_x', 'business', 'active')];
    await changed();
    expect(await current()).toMatchObject({ plan: 'business', status: 'active', stripe_subscription_id: 'sub_x' });

    subscriptions = [subscription('sub_x', 'business', 'past_due')];
    await changed();
    const since = (await current()).past_due_since;
    expect(since).toBeTruthy();
    await changed();
    expect((await current()).past_due_since).toBe(since);

    subscriptions = [subscription('sub_x', 'business', 'active', { cancel_at_period_end: true })];
    await changed();
    expect(await current()).toMatchObject({ past_due_since: null, cancel_at: expect.stringContaining('2033') });

    subscriptions = [subscription('sub_x', 'business', 'canceled')];
    await changed();
    expect(await current()).toMatchObject({ status: 'canceled', stripe_subscription_id: null });
  });

  it('ignores another product on the same Stripe account', async () => {
    await setPlan({ plan: 'starter', status: 'active' });
    subscriptions = [
      { ...subscription('sub_sign', 'business', 'active'), items: { data: [{ price: price('business', 'sign') }] } },
    ];
    await changed();
    expect(await current()).toMatchObject({ plan: 'starter', stripe_subscription_id: null });
    await event('payment_intent.succeeded', { id: 'pi_other', customer: 'cus_unknown' });
  });

  it('adds a top-up once, and takes back what was refunded', async () => {
    await setWallet({ balance_micros: 0, held_micros: 0, auto_refill: false });
    const id = `pi_${randomUUID()}`;
    intent = {
      id,
      status: 'succeeded',
      amount_received: 2500,
      livemode: false,
      metadata: { app: APP, kind: 'topup', auto_refill: 'true' },
      latest_charge: { created: 1_800_000_000, receipt_url: 'https://example.com/r' },
      payment_method: { id: 'pm_1', type: 'card', card: { brand: 'visa', last4: '4242' } },
    };
    const paid = () => event('payment_intent.succeeded', { id, customer: customer() });
    await Promise.all([paid(), paid()]);
    await paid();
    expect((await wallet())!.balance_micros).toBe(25_000_000);

    const refunded = () => event('charge.refunded', { id: 'ch', customer: customer(), payment_intent: id });
    refunds = [{ id: `re_${id}`, amount: 500, status: 'succeeded' }];
    await refunded();
    await refunded();
    expect((await wallet())!.balance_micros).toBe(20_000_000);
    refunds = [{ id: `re_${id}`, amount: 500, status: 'failed' }];
    await refunded();
    await refunded();
    expect((await wallet())!.balance_micros).toBe(25_000_000);
  });

  it('asks for an automatic top-up once while one is running', async () => {
    await setPlan({ status: 'active' });
    await setWallet({
      balance_micros: 1_000_000,
      held_micros: 0,
      auto_refill: true,
      stripe_payment_method_id: 'pm_1',
      refill_started_at: null,
      refill_failed_at: null,
    });
    const mine = async () =>
      (await admin.rpc('claim_refills', { p_limit: 50 })).data!.filter(
        (row: { account_id: string }) => row.account_id === business.accountId,
      );
    expect(await mine()).toMatchObject([{ cents: 1000, customer_id: customer(), payment_method_id: 'pm_1' }]);
    expect(await mine()).toEqual([]);
    await setWallet({ auto_refill: false });
  });
});
