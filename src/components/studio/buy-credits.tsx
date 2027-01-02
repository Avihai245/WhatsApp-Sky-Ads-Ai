'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import { useBilling } from '@/hooks/use-billing';
import { centsToMicros, usd } from '@/lib/billing/plans';
import { CREDIT_PACKS } from '@/lib/studio/prices';

export function BuyCredits({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations('Studio');
  const { canManageMembers } = useAuth();
  const { billing, refresh } = useBilling();
  const [busy, setBusy] = useState<number | null>(null);
  // Kept until an answer comes, so trying again does not buy twice.
  const [order, setOrder] = useState<{ id: string; credits: number } | null>(null);
  const balance = billing?.availableMicros ?? 0;

  const buy = async (credits: number) => {
    const sent = order?.credits === credits ? order : { id: crypto.randomUUID(), credits };
    setOrder(sent);
    setBusy(credits);
    try {
      const res = await fetch('/api/studio/credits', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(sent),
      });
      const data = await res.json();
      if (res.ok) {
        setOrder(null);
        await refresh();
        toast.success(t('buy.done', { count: credits }));
        onClose();
      } else {
        toast.error(data.error || t('errors.failed'));
      }
    } catch {
      toast.error(t('errors.failed'));
    }
    setBusy(null);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('buy.title')}</DialogTitle>
          <DialogDescription>
            {canManageMembers ? t('buy.text') : t('buy.askAdmin')}
          </DialogDescription>
        </DialogHeader>
        {canManageMembers ? (
          <>
            <ul className="flex flex-col gap-2">
              {CREDIT_PACKS.map(({ credits, cents }) => (
                <li
                  key={credits}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-3"
                >
                  <span>
                    <span className="block font-semibold">{t('credits', { count: credits })}</span>
                    <span className="text-xs text-muted-foreground">
                      {t('buy.each', { price: usd(centsToMicros(cents) / credits) })}
                    </span>
                  </span>
                  <Button
                    disabled={busy !== null || balance < centsToMicros(cents)}
                    onClick={() => void buy(credits)}
                    aria-label={t('buy.label', { count: credits, price: usd(centsToMicros(cents)) })}
                  >
                    {busy === credits ? <Loader2 className="animate-spin" aria-hidden /> : null}
                    <bdi dir="ltr">{usd(centsToMicros(cents))}</bdi>
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-muted-foreground">
                {t('buy.balance')} <bdi dir="ltr">{usd(balance)}</bdi>
              </span>
              <Link href="/settings?tab=billing" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                {t('buy.addToBalance')}
              </Link>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
