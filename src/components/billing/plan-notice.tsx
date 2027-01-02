'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { useBilling } from '@/hooks/use-billing';

/** Says that the plan does not include a part of the product. */
export function PlanNotice({ feature }: { feature: 'flows' | 'ai' | 'api' }) {
  const t = useTranslations('Billing.notIncluded');
  const { includes } = useBilling();
  if (includes(feature)) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sky-soft px-4 py-3 text-sm text-sky-text">
      <p className="font-medium">{t(feature)}</p>
      <Link href="/settings?tab=billing" className={buttonVariants({ size: 'sm' })}>
        {t('action')}
      </Link>
    </div>
  );
}
