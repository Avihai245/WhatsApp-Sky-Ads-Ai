import Stripe from 'stripe';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { connectedStripe } from './stripe';

const gone = (err: unknown) =>
  err instanceof Stripe.errors.StripeError && err.code === 'resource_missing';

/**
 * Ends the plan now and removes the customer with the saved cards, so that
 * nothing can be charged again. Stripe keeps the invoices.
 */
export async function endCustomer(accountId: string): Promise<void> {
  const { data, error } = await supabaseAdmin()
    .from('subscriptions')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('account_id', accountId)
    .single();
  if (error) throw error;
  const { stripe_customer_id: customer, stripe_subscription_id: subscription } = data;
  if (!customer) return;
  const connected = await connectedStripe();
  if (!connected) {
    if (subscription) throw new Error('a subscription is open and Stripe is not connected');
    return;
  }
  try {
    // Deleting a customer also cancels every plan they have.
    await connected.stripe.customers.del(customer);
  } catch (err) {
    if (!gone(err)) throw err;
  }
}
