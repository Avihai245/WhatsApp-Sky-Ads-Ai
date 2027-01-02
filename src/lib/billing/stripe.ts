import Stripe from 'stripe';
import { getPlatformSetting } from '@/lib/platform/settings';
import type { PlanId } from './plans';

/**
 * Everything we make in Stripe carries this tag: the account is shared with
 * other products, and theirs are never touched.
 */
export const APP = 'sky-crm';
export const STRIPE_SETTING = 'stripe';

/** Made by stripe-setup.ts from one key, and kept encrypted. */
export interface StripeConnection {
  secretKey: string;
  webhookSecret: string;
  webhookId: string;
  portalConfiguration: string;
  prices: Record<PlanId, string>;
  connectedAt: string;
}

export const isLiveKey = (key: string): boolean => /^(rk|sk)_live_/.test(key);

export const newStripe = (key: string): Stripe =>
  new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000, appInfo: { name: 'Sky CRM' } });

export interface ConnectedStripe {
  stripe: Stripe;
  connection: StripeConnection;
  live: boolean;
}

/** Null until Stripe is connected in the admin area. */
export async function connectedStripe(): Promise<ConnectedStripe | null> {
  const connection = await getPlatformSetting<StripeConnection>(STRIPE_SETTING);
  return connection
    ? {
        stripe: newStripe(connection.secretKey),
        connection,
        live: isLiveKey(connection.secretKey),
      }
    : null;
}

/** The id of a field Stripe gives either as an id or as the whole object. */
export const idOf = (value: string | { id: string } | null | undefined): string | null =>
  typeof value === 'string' ? value : (value?.id ?? null);
