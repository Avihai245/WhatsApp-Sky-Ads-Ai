'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { isOpen, PLANS, type Billing } from '@/lib/billing/plans';
import { createClient } from '@/lib/supabase/client';

interface BillingContextValue {
  /** Null while loading, and if it could not be read. */
  billing: Billing | null;
  refresh: () => Promise<void>;
  /** False only when we know the plan does not include it. */
  includes: (feature: 'flows' | 'ai' | 'api') => boolean;
}

const BillingContext = createContext<BillingContextValue>({
  billing: null,
  refresh: async () => {},
  includes: () => true,
});

async function readBilling(): Promise<Billing | null> {
  const { data, error } = await createClient().rpc('my_billing');
  if (error) console.error('[billing] could not be read:', error.message);
  return data as Billing | null;
}

/** The plan and the balance of the signed-in person's business. */
export function BillingProvider({ children }: { children: ReactNode }) {
  const { accountId } = useAuth();
  const [billing, setBilling] = useState<Billing | null>(null);

  const refresh = useCallback(async () => {
    const found = await readBilling();
    if (found) setBilling(found);
  }, []);

  useEffect(() => {
    if (!accountId) return;
    void readBilling().then((found) => found && setBilling(found));
    // The balance goes down while messages are delivered.
    const again = () => document.visibilityState === 'visible' && void refresh();
    const timer = setInterval(again, 60_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, [accountId, refresh]);

  const value = useMemo<BillingContextValue>(
    () => ({
      billing,
      refresh,
      includes: (feature) =>
        !billing || (isOpen(billing.state) && PLANS[billing.plan][feature]),
    }),
    [billing, refresh],
  );
  return <BillingContext value={value}>{children}</BillingContext>;
}

export const useBilling = () => useContext(BillingContext);
