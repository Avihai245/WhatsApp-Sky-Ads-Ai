import Link from 'next/link';
import { Search } from 'lucide-react';
import { getFormatter, getTranslations } from 'next-intl/server';
import { StateBadge } from '@/components/admin/parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAccounts } from '@/lib/admin/data';
import { requireAdmin } from '@/lib/admin/session';
import { usd, type BillingState } from '@/lib/billing/plans';
import { cn } from '@/lib/utils';

const STATES: BillingState[] = ['trial', 'active', 'grace', 'locked', 'suspended'];
const PER_PAGE = 25;

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const search = typeof params.q === 'string' ? params.q.slice(0, 100) : '';
  const state = STATES.find((s) => s === params.state);
  const page = Math.max(1, Math.min(10_000, Math.trunc(Number(params.page)) || 1));
  const [rows, t, tBilling, format] = await Promise.all([
    getAccounts({ search, state, limit: PER_PAGE, offset: (page - 1) * PER_PAGE }),
    getTranslations('Admin.customers'),
    getTranslations('Billing'),
    getFormatter(),
  ]);
  const total = rows[0]?.total ?? 0;
  const href = (next: { state?: string; page?: number }) => {
    const query = new URLSearchParams();
    if (search) query.set('q', search);
    if (next.state) query.set('state', next.state);
    if (next.page && next.page > 1) query.set('page', String(next.page));
    return `/admin/customers?${query}`;
  };
  return (
    <>
      <h1 className="page-title">{t('title')}</h1>
      <div className="flex flex-col gap-3">
        <form role="search" className="flex gap-2 sm:max-w-md">
          {state && <input type="hidden" name="state" value={state} />}
          <Input name="q" defaultValue={search} aria-label={t('search')} placeholder={t('search')} />
          <Button type="submit" variant="outline">
            <Search aria-hidden />
            {t('find')}
          </Button>
        </form>
        <ul className="flex flex-wrap gap-1.5">
          {[undefined, ...STATES].map((s) => (
            <li key={s ?? 'all'}>
              <Link
                href={href({ state: s })}
                aria-current={s === state ? 'true' : undefined}
                className={cn(
                  'flex h-9 items-center rounded-full px-3.5 text-sm',
                  s === state ? 'ink' : 'control',
                )}
              >
                {s ? tBilling(`states.${s}`) : t('all')}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {rows.length === 0 ? (
        <p className="glass rounded-[22px] p-8 text-center text-muted-foreground">{t('none')}</p>
      ) : (
        <ul className="glass divide-y divide-border overflow-hidden rounded-[22px]">
          {rows.map((a) => (
            <li key={a.id}>
              <Link
                href={`/admin/customers/${a.id}`}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-[var(--control)]"
              >
                <span className="flex min-w-0 flex-1 basis-56 flex-col">
                  <span className="truncate font-medium">{a.name}</span>
                  <bdi className="truncate text-sm text-muted-foreground">{a.owner_email}</bdi>
                </span>
                <StateBadge state={a.state}>{tBilling(`states.${a.state}`)}</StateBadge>
                <span className="text-sm">{tBilling(`plans.${a.plan}.name`)}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {t('messages', { count: a.messages })}
                </span>
                <bdi dir="ltr" className="text-sm tabular-nums">
                  {usd(a.balance_micros)}
                </bdi>
                <span className="text-sm text-muted-foreground">
                  {format.dateTime(new Date(a.created_at), { dateStyle: 'medium' })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > PER_PAGE && (
        <nav aria-label={t('pages')} className="flex items-center justify-between gap-3 text-sm">
          {page > 1 ? <Link href={href({ state, page: page - 1 })}>{t('previous')}</Link> : <span />}
          <span className="text-muted-foreground">
            {t('pageOf', { page, pages: Math.ceil(total / PER_PAGE) })}
          </span>
          {page * PER_PAGE < total ? (
            <Link href={href({ state, page: page + 1 })}>{t('next')}</Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
