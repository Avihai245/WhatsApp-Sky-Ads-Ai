import { CircleAlert, CircleCheck } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { DaysChart } from '@/components/admin/days-chart';
import { Facts, Panel, Stat } from '@/components/admin/parts';
import { getOverview, isOverdue } from '@/lib/admin/data';
import { requireAdmin } from '@/lib/admin/session';
import { centsToMicros, PLAN_IDS, usd } from '@/lib/billing/plans';

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [o, t, tBilling, format] = await Promise.all([
    getOverview(),
    getTranslations('Admin.overview'),
    getTranslations('Billing'),
    getFormatter(),
  ]);
  const money = (micros: number) => <bdi dir="ltr">{usd(micros)}</bdi>;
  const paying = PLAN_IDS.reduce((sum, id) => sum + (o.paying[id] ?? 0), 0);
  const h = o.health;
  const checks: [string, boolean][] = [
    [
      h.lastJobAt
        ? t('health.lastJob', { at: format.relativeTime(new Date(h.lastJobAt), new Date()) })
        : t('health.noJob'),
      !isOverdue(h.lastJobAt, 5 * 60_000),
    ],
    [t('health.failedCalls', { count: h.failedCalls }), h.failedCalls === 0],
    [t('health.waitingEvents', { count: h.waitingEvents }), h.waitingEvents === 0],
    [t('health.lostEvents', { count: h.lostEvents }), h.lostEvents === 0],
    [t('health.numbers', { broken: h.brokenNumbers, all: h.numbers }), h.brokenNumbers === 0],
    [t('health.refills', { count: h.refusedRefills }), h.refusedRefills === 0],
  ];
  return (
    <>
      <h1 className="page-title">{t('title')}</h1>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={t('accounts')}
          value={format.number(o.accounts)}
          note={t('newAccounts', { now: o.newAccounts, before: o.newAccountsBefore })}
        />
        <Stat
          label={t('paying')}
          value={format.number(paying)}
          note={t('trials', { count: o.states.trial ?? 0 })}
        />
        <Stat
          label={t('monthly')}
          value={money(centsToMicros(o.monthlyCents))}
          note={t('monthlyNote')}
        />
        <Stat
          label={t('fees')}
          value={money(o.fees)}
          note={t('feesNote', { count: o.messages })}
        />
      </dl>
      <Panel title={t('messages')} text={t('messagesText')}>
        <DaysChart days={o.days} />
      </Panel>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title={t('health.title')}>
          <ul className="flex flex-col gap-3">
            {checks.map(([text, good]) => (
              <li key={text} className="flex items-start gap-2.5">
                {good ? (
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-label={t('health.good')} />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-label={t('health.bad')} />
                )}
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-border pt-3 text-muted-foreground">
            {t('health.broadcasts', { sending: h.sending, paused: h.paused })}
          </p>
        </Panel>
        <Panel title={t('money')}>
          <Facts
            rows={[
              [t('incomePlans'), money(centsToMicros(o.income.subscription ?? 0))],
              [t('incomeTopups'), money(centsToMicros(o.income.topup ?? 0))],
              [t('balances'), money(o.balances)],
              ...PLAN_IDS.map((id): [string, string] => [
                t('onPlan', { plan: tBilling(`plans.${id}.name`) }),
                format.number(o.paying[id] ?? 0),
              ]),
              [t('locked'), format.number(o.states.locked ?? 0)],
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
