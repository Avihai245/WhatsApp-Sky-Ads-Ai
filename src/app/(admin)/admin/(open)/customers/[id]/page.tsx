import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { LogList } from '@/components/admin/log-list';
import { Facts, Panel, StateBadge } from '@/components/admin/parts';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getAccounts, isUuid } from '@/lib/admin/data';
import { requireAdmin } from '@/lib/admin/session';
import { accountBilling } from '@/lib/billing/checkout';
import { centsToMicros, PLAN_IDS, usd } from '@/lib/billing/plans';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { changeAccount } from '../../../actions';

export default async function AdminCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [a] = await getAccounts({ id });
  if (!a) notFound();
  const db = supabaseAdmin();
  const [billing, people, payments, entries, log, t, tBilling, tSidebar, format] = await Promise.all([
    accountBilling(id),
    db.from('profiles').select('user_id, full_name, email, account_role').eq('account_id', id),
    db
      .from('payments')
      .select('id, kind, plan, amount_cents, refunded_cents, live, document_url, paid_at')
      .eq('account_id', id)
      .order('paid_at', { ascending: false })
      .limit(20),
    db
      .from('wallet_entries')
      .select('id, kind, amount_micros, note, created_at')
      .eq('account_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    db
      .from('admin_log')
      .select('id, actor, action, details, created_at, account_id')
      .eq('account_id', id)
      .order('created_at', { ascending: false })
      .limit(20),
    getTranslations('Admin.customer'),
    getTranslations('Billing'),
    getTranslations('Sidebar'),
    getFormatter(),
  ]);
  for (const { error } of [people, payments, entries, log]) if (error) throw error;
  const date = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium' });
  const money = (micros: number) => <bdi dir="ltr">{usd(micros)}</bdi>;
  const plan = tBilling(`plans.${a.plan}.name`);
  const hidden = (action: string) => (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
    </>
  );
  const roles = {
    owner: 'roleOwner',
    admin: 'roleAdmin',
    agent: 'roleAgent',
    viewer: 'roleViewer',
  } as const;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="page-title me-auto min-w-0 break-words">{a.name}</h1>
        <StateBadge state={a.state}>{tBilling(`states.${a.state}`)}</StateBadge>
        <Link href="/admin/customers" className="text-sm text-sky-text">
          {t('back')}
        </Link>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title={t('about')} text={t('privacy')}>
          <Facts
            rows={[
              [t('since'), date(a.created_at)],
              [t('plan'), a.paying ? t('planPaid', { plan }) : t('planFree', { plan })],
              ...(a.state === 'trial'
                ? [[t('trialEnds'), date(billing.trialEndsAt)] as [string, string]]
                : []),
              ...(billing.periodEnd
                ? [[t('periodEnd'), date(billing.periodEnd)] as [string, string]]
                : []),
              [t('balance'), money(a.balance_micros)],
              [t('credits'), format.number(billing.credits)],
              [t('messages'), format.number(a.messages)],
              [t('contacts'), format.number(a.contacts)],
              [t('phone'), a.phone ? <bdi dir="ltr">{a.phone}</bdi> : t('noPhone')],
              ...(a.phone_problem ? [[t('phoneProblem'), a.phone_problem] as [string, string]] : []),
              [t('lastMessage'), a.last_message_at ? date(a.last_message_at) : t('never')],
            ]}
          />
        </Panel>
        <Panel title={t('actions')}>
          <div className="flex flex-col gap-5 [&>*+*]:border-t [&>*+*]:border-border [&>*+*]:pt-5">
            <ActionForm action={changeAccount}>
              {hidden('credit')}
              <input type="hidden" name="ref" value={randomUUID()} />
              <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="amount">{t('amount')}</Label>
                  <Input id="amount" name="amount" type="number" step="0.01" min="-1000" max="1000" required dir="ltr" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="note">{t('note')}</Label>
                  <Input id="note" name="note" required minLength={3} maxLength={300} />
                </div>
              </div>
              <SubmitButton variant="outline" className="self-start">
                {t('credit')}
              </SubmitButton>
            </ActionForm>
            <ActionForm action={changeAccount}>
              {hidden('credits')}
              <input type="hidden" name="ref" value={randomUUID()} />
              <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="credits">{t('creditsAmount')}</Label>
                  <Input id="credits" name="amount" type="number" step="1" min="-10000" max="10000" required dir="ltr" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="credits-note">{t('note')}</Label>
                  <Input id="credits-note" name="note" required minLength={3} maxLength={300} />
                </div>
              </div>
              <SubmitButton variant="outline" className="self-start">
                {t('changeCredits')}
              </SubmitButton>
            </ActionForm>
            {!a.paying && (
              <>
                <ActionForm action={changeAccount}>
                  {hidden('trial')}
                  <p className="text-muted-foreground">{t('trialText')}</p>
                  <SubmitButton variant="outline" className="self-start">
                    {t('trial')}
                  </SubmitButton>
                </ActionForm>
                <ActionForm action={changeAccount}>
                  {hidden('plan')}
                  <fieldset className="flex flex-wrap gap-4">
                    <legend className="mb-2 text-muted-foreground">{t('planText')}</legend>
                    {PLAN_IDS.map((p) => (
                      <label key={p} className="flex min-h-9 items-center gap-2">
                        <input type="radio" name="plan" value={p} defaultChecked={p === a.plan} />
                        {tBilling(`plans.${p}.name`)}
                      </label>
                    ))}
                  </fieldset>
                  <SubmitButton variant="outline" className="self-start">
                    {t('givePlan')}
                  </SubmitButton>
                </ActionForm>
              </>
            )}
            <ActionForm action={changeAccount}>
              {hidden(a.state === 'suspended' ? 'unsuspend' : 'suspend')}
              <p className="text-muted-foreground">{t('suspendText')}</p>
              <SubmitButton
                variant={a.state === 'suspended' ? 'outline' : 'destructive'}
                className="self-start"
              >
                {a.state === 'suspended' ? t('unsuspend') : t('suspend')}
              </SubmitButton>
            </ActionForm>
          </div>
        </Panel>
        <Panel title={t('people')}>
          <Facts
            rows={(people.data ?? []).map((p) => [
              <span key={p.user_id} className="flex flex-col">
                <span className="text-foreground">{p.full_name}</span>
                <bdi>{p.email}</bdi>
              </span>,
              tSidebar(roles[p.account_role as keyof typeof roles]),
            ])}
          />
        </Panel>
        <Panel title={t('money')}>
          {payments.data!.length + entries.data!.length === 0 ? (
            <p className="text-muted-foreground">{t('noMoney')}</p>
          ) : (
            <Facts
              rows={[
                ...payments.data!.map((p): [React.ReactNode, React.ReactNode] => [
                  <span key={p.id}>
                    {p.document_url ? (
                      <a href={p.document_url} target="_blank" rel="noreferrer" className="text-sky-text">
                        {t(`payment.${p.kind}`)}
                      </a>
                    ) : (
                      t(`payment.${p.kind}`)
                    )}{' '}
                    {date(p.paid_at)}
                    {!p.live && ` ${t('test')}`}
                  </span>,
                  money(centsToMicros(p.amount_cents - p.refunded_cents)),
                ]),
                ...entries
                  .data!.filter((e) => e.kind !== 'topup')
                  .map((e): [React.ReactNode, React.ReactNode] => [
                    `${t(`entry.${e.kind}`)} ${date(e.created_at)}${e.note ? `: ${e.note}` : ''}`,
                    money(e.amount_micros),
                  ]),
              ]}
            />
          )}
        </Panel>
      </div>
      <Panel title={t('log')}>
        <LogList rows={log.data!} />
      </Panel>
    </>
  );
}
