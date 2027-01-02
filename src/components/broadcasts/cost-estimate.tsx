'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useBilling } from '@/hooks/use-billing';
import { metaPrice } from '@/lib/billing/meta-prices';
import { MESSAGE_FEES, MICROS, templateKind, usd } from '@/lib/billing/plans';

/** What a broadcast costs if everybody gets it: our fee and Meta's price. */
export function CostEstimate({
  phones,
  category,
}: {
  phones: string[];
  category: string | null | undefined;
}) {
  const t = useTranslations('Billing.cost');
  const { billing } = useBilling();
  const kind = templateKind(category);
  const ours = phones.length * MESSAGE_FEES[kind];
  const meta = phones.reduce((sum, phone) => sum + metaPrice(phone, kind), 0) * MICROS;
  const short = billing ? ours - billing.availableMicros : 0;
  const rows: [string, number][] = [
    [t('ours'), ours],
    [t('meta'), meta],
  ];
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card/50 p-4 text-sm">
      <p className="font-medium text-foreground">{t('title')}</p>
      <dl className="space-y-1.5">
        {rows.map(([name, micros]) => (
          <div key={name} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="tabular-nums" dir="ltr">{usd(micros)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-border pt-2 font-semibold">
          <dt>{t('total')}</dt>
          <dd className="tabular-nums" dir="ltr">{usd(ours + meta)}</dd>
        </div>
      </dl>
      <p className="text-xs text-muted-foreground">{t('note')}</p>
      {short > 0 && billing ? (
        <p role="alert" className="rounded-xl bg-warn-soft px-3 py-2 text-warn">
          {t('short', { amount: usd(billing.availableMicros) })}{' '}
          <Link href="/settings?tab=billing" className="font-medium underline underline-offset-4">
            {t('add')}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
