// Sends our real requests to stripe-mock, which checks them against Stripe's
// own description of its API. Skipped when it is not running:
//   docker run --rm -p 12111:12111 stripe/stripe-mock

import type { User } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { portalUrl, runRefills, subscribeUrl, topupUrl } from '@/lib/billing/checkout';
import { endCustomer } from '@/lib/billing/end-customer';
import { connectStripe } from '@/lib/billing/stripe-setup';
import { setPlatformSetting } from '@/lib/platform/settings';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

vi.mock('@/lib/billing/stripe', async (original) => {
  const real = await original<typeof import('@/lib/billing/stripe')>();
  const newStripe = (key: string) =>
    new Stripe(key, { host: '127.0.0.1', port: 12111, protocol: 'http' });
  return {
    ...real,
    newStripe,
    connectedStripe: async () => {
      const connected = await real.connectedStripe();
      return connected && { ...connected, stripe: newStripe(connected.connection.secretKey) };
    },
  };
});

const running = await fetch('http://127.0.0.1:12111/').then(
  () => true,
  () => false,
);

describe.skipIf(!running)('requests to Stripe', () => {
  let business: Business;
  let buyer: Parameters<typeof subscribeUrl>[0];
  const settings = async () =>
    (await admin.from('platform_settings').select('key').eq('key', 'stripe')).data!;

  beforeAll(async () => {
    vi.stubEnv('ADMIN_EMAILS', 'boss@isolation.test');
    business = await createBusiness('stripe');
    await admin
      .from('subscriptions')
      .update({ stripe_customer_id: null, status: 'trialing' })
      .eq('account_id', business.accountId);
    buyer = {
      accountId: business.accountId,
      user: { email: 'boss@isolation.test', email_confirmed_at: '2027-01-01' } as User,
      siteUrl: 'https://crm.example.com',
      locale: 'he',
    };
  });
  afterAll(async () => {
    await setPlatformSetting('stripe', null);
    await deleteBusiness(business);
  });

  it('refuses a key that opens everything', async () => {
    await expect(connectStripe('sk_test_123', 'https://crm.example.com')).rejects.toMatchObject({
      problem: 'full_key',
    });
  });

  it('builds the connection', async () => {
    await connectStripe('rk_test_123', 'https://crm.example.com');
    expect(await settings()).toHaveLength(1);
  });

  it('opens test payments only to the people who run the product', async () => {
    const stranger = { ...buyer, user: { ...buyer.user, email: 'a@b.test' } as User };
    await expect(subscribeUrl(stranger, 'pro')).rejects.toMatchObject({ problem: 'not_open' });
    await expect(
      subscribeUrl({ ...buyer, user: { ...buyer.user, email_confirmed_at: undefined } as User }, 'pro'),
    ).rejects.toMatchObject({ problem: 'not_open' });
  });

  it('builds the pages for a plan, a top-up and the card', async () => {
    // stripe-mock answers with an empty page address.
    await subscribeUrl(buyer, 'business');
    await topupUrl(buyer, 1000, true);
    expect(await portalUrl(business.accountId, buyer.siteUrl)).toBeTruthy();
  });

  it('charges a saved card for an automatic top-up', async () => {
    await admin
      .from('wallets')
      .update({ balance_micros: 0, auto_refill: true, stripe_payment_method_id: 'pm_card_visa' })
      .eq('account_id', business.accountId);
    expect((await runRefills()).failed).toBe(0);
  });

  it('removes the customer of a business that leaves', async () => {
    await expect(endCustomer(business.accountId)).resolves.toBeUndefined();
  });
});
