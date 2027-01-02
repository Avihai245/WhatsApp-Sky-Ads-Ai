'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Check, CreditCard, Loader2, Wallet } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/hooks/use-auth';
import { useBilling } from '@/hooks/use-billing';
import { FORMAT_LOCALES, type AppLocale } from '@/i18n/locales';
import {
  centsToMicros,
  MARKETING_VOLUME,
  MESSAGE_FEES,
  MESSAGE_KINDS,
  overLimit,
  PLAN_IDS,
  PLANS,
  REFILL_BELOW_MICROS,
  TOPUP_CENTS,
  usd,
  type Billing,
  type PlanId,
} from '@/lib/billing/plans';
import { cn } from '@/lib/utils';
import { SettingsPanelHead } from './settings-panel-head';

interface Details {
  canPay: boolean;
  usage: { kind: string; messages: number; micros: number }[];
  payments: {
    id: string;
    kind: 'subscription' | 'topup';
    plan: string | null;
    amount_cents: number;
    refunded_cents: number;
    document_url: string | null;
    paid_at: string;
  }[];
  entries: { id: string; kind: string; amount_micros: number; created_at: string }[];
}

async function readDetails(session?: string | null): Promise<Details | null> {
  const res = await fetch(`/api/billing${session ? `?paid=${encodeURIComponent(session)}` : ''}`);
  return res.ok ? res.json() : null;
}

export function BillingPanel() {
  const t = useTranslations('Billing');
  const locale = FORMAT_LOCALES[useLocale() as AppLocale];
  const router = useRouter();
  const paid = useSearchParams().get('paid');
  const { canManageMembers } = useAuth();
  const { billing, refresh } = useBilling();
  const [details, setDetails] = useState<Details | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [asked, setAsked] = useState<PlanId | 'cancel' | null>(null);

  const load = useCallback(
    async () => {
      const found = await readDetails();
      if (found) setDetails(found);
      await refresh();
    },
    [refresh],
  );

  useEffect(() => {
    if (!canManageMembers) return;
    void readDetails(paid).then((found) => {
      if (found) setDetails(found);
      if (!paid) return;
      void refresh();
      toast.success(t('thanks'));
      router.replace('/settings?tab=billing', { scroll: false });
    });
  }, [canManageMembers, paid, refresh, router, t]);

  const act = async (name: string, body: Record<string, unknown>) => {
    setBusy(name);
    try {
      const res = await fetch('/api/billing', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || t('errors.failed'));
      } else if (data.url) {
        window.location.assign(data.url);
        return;
      } else {
        toast.success(t('saved'));
        await load();
      }
    } catch {
      toast.error(t('errors.failed'));
    }
    setBusy(null);
  };

  const choose = (plan: PlanId) => {
    if (billing?.paying) setAsked(plan);
    else void act(plan, { action: 'subscribe', plan });
  };

  const date = (value: string) =>
    new Date(value).toLocaleDateString(locale, { dateStyle: 'medium' });

  return (
    <section className="max-w-4xl animate-in space-y-5 fade-in-50 duration-200">
      <SettingsPanelHead title={t('title')} description={t('description')} />
      {!billing ? (
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label={t('loading')} />
      ) : (
        <>
          {details && !details.canPay ? (
            <p className="rounded-2xl bg-sky-soft px-4 py-3 text-sm font-medium text-sky-text">
              {t('errors.not_open')}
            </p>
          ) : null}
          <Current
            billing={billing}
            canManage={canManageMembers}
            busy={busy}
            date={date}
            onCancel={() => setAsked('cancel')}
            onResume={() => act('resume', { action: 'resume' })}
            onPortal={() => act('portal', { action: 'portal' })}
          />
          <Plans
            billing={billing}
            disabled={!canManageMembers || !details?.canPay || busy !== null}
            busy={busy}
            onChoose={choose}
          />
          <Balance
            billing={billing}
            details={details}
            disabled={!canManageMembers || !details?.canPay || busy !== null}
            busy={busy}
            act={act}
          />
          {details && (details.payments.length > 0 || details.entries.length > 0) ? (
            <History details={details} date={date} />
          ) : null}
        </>
      )}

      <Dialog open={asked !== null} onOpenChange={(open) => !open && setAsked(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {asked === 'cancel'
                ? t('cancelTitle')
                : t('changeTitle', { plan: asked ? t(`plans.${asked}.name`) : '' })}
            </DialogTitle>
            <DialogDescription>
              {asked === 'cancel'
                ? t('cancelText', { date: billing?.periodEnd ? date(billing.periodEnd) : '' })
                : asked && billing && PLANS[asked].cents > PLANS[billing.plan].cents
                  ? t('upgradeText')
                  : t('downgradeText')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsked(null)}>
              {t('back')}
            </Button>
            <Button
              variant={asked === 'cancel' ? 'destructive' : 'default'}
              onClick={() => {
                const plan = asked;
                setAsked(null);
                void act(plan!, plan === 'cancel' ? { action: 'cancel' } : { action: 'change', plan });
              }}
            >
              {asked === 'cancel' ? t('cancelConfirm') : t('changeConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Current({
  billing,
  canManage,
  busy,
  date,
  onCancel,
  onResume,
  onPortal,
}: {
  billing: Billing;
  canManage: boolean;
  busy: string | null;
  date: (value: string) => string;
  onCancel: () => void;
  onResume: () => void;
  onPortal: () => void;
}) {
  const t = useTranslations('Billing');
  const plan = PLANS[billing.plan];
  const { state, usage } = billing;
  const bad = state === 'locked' || state === 'suspended' || state === 'grace';
  const rows: [string, number, number | null][] = [
    ['members', usage.members + usage.invitations, plan.members],
    ['contacts', usage.contacts, plan.contacts],
    ['automations', usage.automations, plan.automations],
  ];
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2">
            {t(`plans.${billing.plan}.name`)}
            <Badge className={cn(bad ? 'bg-bad-soft text-bad' : 'bg-ok-soft text-ok')}>
              {t(`states.${state}`)}
            </Badge>
          </CardTitle>
          <CardDescription className="mt-1">
            {billing.cancelAt
              ? t('endsOn', { date: date(billing.cancelAt) })
              : state === 'trial'
                ? t('trialUntil', { date: date(billing.trialEndsAt) })
                : billing.periodEnd && state === 'active'
                  ? t('renewsOn', { date: date(billing.periodEnd) })
                  : t(`stateText.${state}`)}
          </CardDescription>
        </div>
        {canManage && billing.paying ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy !== null} onClick={onPortal}>
              <CreditCard />
              {t('portal')}
            </Button>
            {billing.cancelAt ? (
              <Button size="sm" disabled={busy !== null} onClick={onResume}>
                {t('resume')}
              </Button>
            ) : (
              <Button size="sm" variant="ghost" disabled={busy !== null} onClick={onCancel}>
                {t('cancel')}
              </Button>
            )}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-3">
        {rows.map(([name, used, max]) => (
          <div key={name}>
            <p className="flex justify-between gap-2 text-sm">
              <span className="text-muted-foreground">{t(`things.${name}`)}</span>
              <span className="font-medium tabular-nums" dir="ltr">
                {max === null
                  ? used.toLocaleString()
                  : `${used.toLocaleString()} / ${max.toLocaleString()}`}
              </span>
            </p>
            {max !== null ? (
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn('h-full rounded-full', used >= max ? 'bg-bad' : 'bg-primary')}
                  style={{ width: `${Math.min(100, (used / max) * 100)}%` }}
                />
              </div>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function Plans({
  billing,
  disabled,
  busy,
  onChoose,
}: {
  billing: Billing;
  disabled: boolean;
  busy: string | null;
  onChoose: (plan: PlanId) => void;
}) {
  const t = useTranslations('Billing');
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {PLAN_IDS.map((id) => {
        const plan = PLANS[id];
        const current = billing.paying && billing.plan === id;
        const over = overLimit(billing.usage, id);
        const lines = [
          t('features.members', { count: plan.members }),
          t('features.contacts', { count: plan.contacts }),
          plan.automations === null
            ? t('features.automations')
            : t('features.someAutomations', { count: plan.automations }),
          ...(plan.flows ? [t('features.flows')] : []),
          ...(plan.ai ? [t('features.ai')] : []),
          ...(plan.api ? [t('features.api')] : []),
        ];
        return (
          <Card key={id} className={cn(current && 'ring-2 ring-primary')}>
            <CardHeader>
              <CardTitle>{t(`plans.${id}.name`)}</CardTitle>
              <CardDescription>{t(`plans.${id}.for`)}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
              <p>
                <span className="text-3xl font-semibold tracking-tight" dir="ltr">
                  {usd(centsToMicros(plan.cents))}
                </span>{' '}
                <span className="text-sm text-muted-foreground">{t('perMonth')}</span>
              </p>
              <ul className="flex-1 space-y-2 text-sm">
                {lines.map((line) => (
                  <li key={line} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
                    {line}
                  </li>
                ))}
              </ul>
              {!current && over.length > 0 ? (
                <p className="text-xs text-warn">
                  {t('errors.over_limit', { over: over.map((what) => t(`things.${what}`)).join(', ') })}
                </p>
              ) : null}
              <Button
                variant={id === 'pro' && !current ? 'default' : 'outline'}
                disabled={disabled || current || over.length > 0}
                onClick={() => onChoose(id)}
              >
                {busy === id ? <Loader2 className="animate-spin" /> : null}
                {current ? t('currentPlan') : billing.paying ? t('switchTo') : t('choose')}
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

function Balance({
  billing,
  details,
  disabled,
  busy,
  act,
}: {
  billing: Billing;
  details: Details | null;
  disabled: boolean;
  busy: string | null;
  act: (name: string, body: Record<string, unknown>) => Promise<void>;
}) {
  const t = useTranslations('Billing');
  const [cents, setCents] = useState<number>(TOPUP_CENTS[0]);
  const [save, setSave] = useState(false);
  const refill = (change: Partial<{ on: boolean; below: number; cents: number }>) =>
    act('refill', {
      action: 'refill',
      on: billing.autoRefill,
      below: billing.refillBelowMicros,
      cents: billing.refillCents,
      ...change,
    });
  const select =
    'control h-9 rounded-xl px-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="size-4 text-primary" aria-hidden />
          {t('balance.title')}
        </CardTitle>
        <CardDescription>{t('balance.text')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <p
            className={cn(
              'text-4xl font-semibold tracking-tight',
              billing.availableMicros <= 0 && 'text-bad',
            )}
          >
            <span dir="ltr">{usd(billing.availableMicros)}</span>
          </p>
          {billing.heldMicros > 0 ? (
            <p className="text-xs text-muted-foreground">
              {t('balance.held', { amount: usd(billing.heldMicros) })}
            </p>
          ) : null}
          <fieldset disabled={disabled} className="space-y-3">
            <legend className="mb-2 text-sm font-medium">{t('balance.add')}</legend>
            <div className="flex flex-wrap gap-2">
              {TOPUP_CENTS.map((amount) => (
                <label
                  key={amount}
                  className="control cursor-pointer rounded-full px-4 py-1.5 text-sm has-checked:border-primary has-checked:bg-sky-soft has-checked:text-sky-text has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                >
                  <input
                    type="radio"
                    name="topup"
                    className="sr-only"
                    checked={cents === amount}
                    onChange={() => setCents(amount)}
                  />
                  ${amount / 100}
                </label>
              ))}
            </div>
            {!billing.card ? (
              <label className="flex items-start gap-2 text-sm">
                <Checkbox
                  checked={save}
                  disabled={disabled}
                  onCheckedChange={(checked) => setSave(checked === true)}
                  className="mt-0.5"
                />
                {t('balance.saveCard', {
                  amount: `$${billing.refillCents / 100}`,
                  below: `$${billing.refillBelowMicros / 1e6}`,
                })}
              </label>
            ) : null}
            <Button
              disabled={disabled}
              onClick={() => act('topup', { action: 'topup', cents, autoRefill: save })}
            >
              {busy === 'topup' ? <Loader2 className="animate-spin" /> : null}
              {t('balance.pay', { amount: `$${cents / 100}` })}
            </Button>
          </fieldset>
          {billing.card ? (
            <div className="space-y-2 border-t border-border pt-4">
              <label className="flex items-center justify-between gap-3 text-sm font-medium">
                {t('balance.auto')}
                <Switch
                  checked={billing.autoRefill}
                  disabled={disabled}
                  onCheckedChange={(on) => void refill({ on })}
                />
              </label>
              {billing.autoRefill ? (
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {t.rich('balance.autoText', {
                    amount: () => (
                      <select
                        aria-label={t('balance.autoAmount')}
                        className={select}
                        disabled={disabled}
                        value={billing.refillCents}
                        onChange={(e) => void refill({ cents: Number(e.target.value) })}
                      >
                        {TOPUP_CENTS.map((amount) => (
                          <option key={amount} value={amount}>
                            ${amount / 100}
                          </option>
                        ))}
                      </select>
                    ),
                    below: () => (
                      <select
                        aria-label={t('balance.autoBelow')}
                        className={select}
                        disabled={disabled}
                        value={billing.refillBelowMicros}
                        onChange={(e) => void refill({ below: Number(e.target.value) })}
                      >
                        {REFILL_BELOW_MICROS.map((amount) => (
                          <option key={amount} value={amount}>
                            ${amount / 1e6}
                          </option>
                        ))}
                      </select>
                    ),
                  })}
                </div>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {t('balance.card')} <bdi dir="ltr">{billing.card}</bdi>
              </p>
            </div>
          ) : null}
        </div>

        <div>
          <table className="w-full text-sm">
            <caption className="mb-2 text-start text-sm font-medium">{t('fees.title')}</caption>
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="pb-2 text-start font-normal">{t('fees.kind')}</th>
                <th scope="col" className="pb-2 text-end font-normal">{t('fees.each')}</th>
                <th scope="col" className="pb-2 text-end font-normal">{t('fees.month')}</th>
              </tr>
            </thead>
            <tbody>
              {MESSAGE_KINDS.map((kind) => {
                const used = details?.usage.find((row) => row.kind === kind);
                return (
                  <tr key={kind} className="border-t border-border">
                    <th scope="row" className="py-2 text-start font-normal">{t(`kinds.${kind}`)}</th>
                    <td className="py-2 text-end tabular-nums">
                      <bdi dir="ltr">{usd(MESSAGE_FEES[kind])}</bdi>
                    </td>
                    <td className="py-2 text-end tabular-nums">
                      <bdi dir="ltr">
                        {used ? `${used.messages.toLocaleString()} · ${usd(used.micros)}` : '0'}
                      </bdi>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            {t('fees.volume', {
              count: MARKETING_VOLUME.above.toLocaleString(),
              fee: usd(MARKETING_VOLUME.micros),
            })}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{t('fees.meta')}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function History({
  details,
  date,
}: {
  details: Details;
  date: (value: string) => string;
}) {
  const t = useTranslations('Billing');
  const rows = [
    ...details.payments.map((payment) => ({
      id: payment.id,
      at: payment.paid_at,
      name:
        payment.kind === 'topup'
          ? t('history.topup')
          : t('history.subscription', { plan: t(`plans.${payment.plan ?? 'pro'}.name`) }),
      micros: centsToMicros(payment.amount_cents),
      back: payment.refunded_cents,
      url: payment.document_url,
    })),
    // A top-up is already there as a payment.
    ...details.entries
      .filter((entry) => entry.kind !== 'topup')
      .map((entry) => ({
        id: entry.id,
        at: entry.created_at,
        name: t(`history.${entry.kind}`),
        micros: entry.amount_micros,
        back: 0,
        url: null,
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('history.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border text-sm">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <span className="w-28 text-muted-foreground">{date(row.at)}</span>
              <span className="min-w-0 flex-1">
                {row.name}
                {row.back > 0 ? (
                  <span className="text-muted-foreground">
                    {' '}
                    {t('history.returned', { amount: usd(centsToMicros(row.back)) })}
                  </span>
                ) : null}
              </span>
              <span className="font-medium tabular-nums" dir="ltr">
                {usd(row.micros)}
              </span>
              {row.url ? (
                <a
                  href={row.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-text underline-offset-4 hover:underline"
                >
                  {t('history.document')}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
