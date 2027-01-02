import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Panel } from '@/components/admin/parts';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { requireAdmin } from '@/lib/admin/session';
import { centsToMicros, usd } from '@/lib/billing/plans';
import { connectedStripe } from '@/lib/billing/stripe';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { saveStripe } from '../../actions';

// The same list stripe-setup.ts tries the key for.
const WRITE =
  'Customers, Subscriptions, Checkout Sessions, Customer portal, PaymentIntents, Charges and Refunds, Products, Prices, Webhook Endpoints';
const READ = 'Invoices, Payment Methods';

export default async function AdminPaymentsPage() {
  await requireAdmin();
  const [connected, payments, t, format] = await Promise.all([
    connectedStripe(),
    supabaseAdmin()
      .from('payments')
      .select('id, account_id, kind, amount_cents, refunded_cents, live, paid_at, accounts(name)')
      .order('paid_at', { ascending: false })
      .limit(50),
    getTranslations('Admin'),
    getFormatter(),
  ]);
  if (payments.error) throw payments.error;
  return (
    <>
      <h1 className="page-title">{t('payments.title')}</h1>
      <Panel title={t('payments.stripe')} text={t('payments.stripeText')}>
        <div className="flex flex-col gap-5">
          {connected && (
            <div className="flex flex-wrap items-center gap-3">
              <Badge className={connected.live ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}>
                {connected.live ? t('payments.live') : t('payments.test')}
              </Badge>
              <span className="text-muted-foreground">
                {t('payments.since', {
                  date: format.dateTime(new Date(connected.connection.connectedAt), {
                    dateStyle: 'medium',
                  }),
                })}
              </span>
              <span className="w-full text-muted-foreground">
                {connected.live ? t('payments.liveText') : t('payments.testText')}
              </span>
              <ActionForm action={saveStripe}>
                <input type="hidden" name="disconnect" value="true" />
                <SubmitButton variant="destructive" size="sm">
                  {t('payments.disconnect')}
                </SubmitButton>
              </ActionForm>
            </div>
          )}
          <ActionForm action={saveStripe} className="max-w-xl">
            <Label htmlFor="key">{connected ? t('payments.replace') : t('payments.key')}</Label>
            <Input
              id="key"
              name="key"
              type="password"
              dir="ltr"
              required
              autoComplete="off"
              placeholder="rk_live_..."
              aria-describedby="key-help"
            />
            <div id="key-help" className="text-muted-foreground">
              <p>{t('payments.keyHelp')}</p>
              <p>
                {t('payments.write')} <bdi dir="ltr">{WRITE}</bdi>
              </p>
              <p>
                {t('payments.read')} <bdi dir="ltr">{READ}</bdi>
              </p>
            </div>
            <SubmitButton className="self-start">{t('payments.connect')}</SubmitButton>
          </ActionForm>
        </div>
      </Panel>
      <Panel title={t('payments.last')}>
        {payments.data.length === 0 ? (
          <p className="text-muted-foreground">{t('payments.none')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {payments.data.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-2.5">
                {p.account_id ? (
                  <Link href={`/admin/customers/${p.account_id}`} className="me-auto font-medium">
                    {(p.accounts as unknown as { name: string } | null)?.name}
                  </Link>
                ) : (
                  <span className="me-auto text-muted-foreground">{t('payments.deleted')}</span>
                )}
                {!p.live && <Badge variant="secondary">{t('customer.test')}</Badge>}
                <span>{t(`customer.payment.${p.kind}`)}</span>
                <span className="text-muted-foreground">
                  {format.dateTime(new Date(p.paid_at), { dateStyle: 'medium' })}
                </span>
                <bdi dir="ltr" className="font-medium tabular-nums">
                  {usd(centsToMicros(p.amount_cents - p.refunded_cents))}
                </bdi>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
