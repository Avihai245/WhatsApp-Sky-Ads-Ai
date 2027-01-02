'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useBilling } from '@/hooks/use-billing';
import { MICROS, type Billing } from '@/lib/billing/plans';
import { cn } from '@/lib/utils';

const DAY = 86_400_000;
const LOW_MICROS = MICROS / 2;

type Notice = { id: string; tone: 'info' | 'warn' | 'bad'; days?: number };

export function billingNotice(billing: Billing, now: number): Notice | null {
  const trialDays = Math.ceil((new Date(billing.trialEndsAt).getTime() - now) / DAY);
  if (billing.state === 'suspended') return { id: 'suspended', tone: 'bad' };
  if (billing.state === 'locked') {
    return { id: billing.pastDueSince ? 'unpaid' : 'ended', tone: 'bad' };
  }
  if (billing.state === 'grace') return { id: 'pastDue', tone: 'bad' };
  if (billing.availableMicros <= 0) return { id: 'noBalance', tone: 'bad' };
  if (billing.refillFailedAt) return { id: 'refillFailed', tone: 'bad' };
  if (billing.availableMicros < LOW_MICROS && !billing.autoRefill) {
    return { id: 'lowBalance', tone: 'warn' };
  }
  if (billing.state === 'trial' && !billing.paying) {
    return { id: 'trial', tone: trialDays <= 3 ? 'warn' : 'info', days: trialDays };
  }
  return null;
}

/** One line above every page, when the plan or the balance needs attention. */
export function BillingBanner() {
  const t = useTranslations('Billing.banner');
  const { billing } = useBilling();
  const { canManageMembers } = useAuth();
  const pathname = usePathname();
  const [now] = useState(() => Date.now());
  const onBilling = useSearchParams().get('tab') === 'billing' && pathname === '/settings';
  if (!billing) return null;
  const notice = billingNotice(billing, now);
  // The trial is mentioned on the dashboard, and everywhere near its end.
  if (!notice || (notice.tone === 'info' && pathname !== '/dashboard')) return null;

  return (
    <div
      role={notice.tone === 'bad' ? 'alert' : 'status'}
      className={cn(
        'mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-4 py-2.5 text-sm',
        notice.tone === 'bad' && 'bg-bad-soft text-bad',
        notice.tone === 'warn' && 'bg-warn-soft text-warn',
        notice.tone === 'info' && 'bg-sky-soft text-sky-text',
      )}
    >
      <p className="min-w-0 font-medium">
        {t(notice.id, { days: notice.days ?? 0 })}
        {!canManageMembers && notice.tone === 'bad' ? ` ${t('askAdmin')}` : ''}
      </p>
      {canManageMembers && !onBilling && notice.id !== 'suspended' ? (
        <Link
          href="/settings?tab=billing"
          className={cn(buttonVariants({ size: 'sm', variant: notice.tone === 'info' ? 'outline' : 'default' }))}
        >
          {t(['noBalance', 'lowBalance', 'refillFailed'].includes(notice.id) ? 'toBalance' : 'toPlans')}
        </Link>
      ) : null}
    </div>
  );
}
