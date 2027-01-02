import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  canPay,
  changePlan,
  PayError,
  portalUrl,
  setCanceled,
  settleCheckout,
  subscribeUrl,
  topupUrl,
} from '@/lib/billing/checkout';
import { isPlanId, REFILL_BELOW_MICROS, TOPUP_CENTS } from '@/lib/billing/plans';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { currentLocale } from '@/lib/i18n/current-locale';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { getBaseUrl } from '@/lib/site-url';

const t = getT('Billing');

function answer(err: unknown): NextResponse {
  if (err instanceof PayError) {
    const over = err.over.map((what) => t(`things.${what}`)).join(', ');
    return NextResponse.json({ error: t(`errors.${err.problem}`, { over }) }, { status: 409 });
  }
  return toErrorResponse(err);
}

/** Whether this person can pay now, and what was paid and added so far. */
export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin');
    const { data } = await supabase.auth.getUser();
    const session = new URL(request.url).searchParams.get('paid');
    if (session?.startsWith('cs_')) {
      // The event from Stripe does the same, so a failure here loses nothing.
      await settleCheckout(accountId, session).catch((err) =>
        console.error('[billing] a checkout was not settled:', err),
      );
    }
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const [open, usage, payments, entries] = await Promise.all([
      canPay(data.user!),
      supabase.rpc('my_message_usage', { p_from: monthStart.toISOString() }),
      supabase
        .from('payments')
        .select('id, kind, plan, amount_cents, refunded_cents, document_url, paid_at')
        .order('paid_at', { ascending: false })
        .limit(24),
      supabase
        .from('wallet_entries')
        .select('id, kind, amount_micros, created_at')
        .order('created_at', { ascending: false })
        .limit(24),
    ]);
    for (const { error } of [usage, payments, entries]) if (error) throw error;
    return NextResponse.json({
      canPay: open,
      usage: usage.data,
      payments: payments.data,
      entries: entries.data,
    });
  } catch (err) {
    return answer(err);
  }
}

/** Everything a business does with its plan and balance. */
export async function POST(request: Request) {
  try {
    const { supabase, accountId, userId } = await requireRole('admin');
    const limit = await checkRateLimit(`billing:${userId}`, RATE_LIMITS.adminAction);
    if (!limit.success) return rateLimitResponse(limit);
    const { data } = await supabase.auth.getUser();
    const buyer = {
      accountId,
      user: data.user!,
      siteUrl: getBaseUrl(request),
      locale: currentLocale(),
    };
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const refused = () => NextResponse.json({ error: t('errors.badRequest') }, { status: 400 });

    switch (body.action) {
      case 'subscribe':
        if (!isPlanId(body.plan)) return refused();
        return NextResponse.json({ url: await subscribeUrl(buyer, body.plan) });
      case 'change':
        if (!isPlanId(body.plan)) return refused();
        await changePlan(accountId, body.plan);
        return NextResponse.json({ ok: true });
      case 'cancel':
      case 'resume':
        await setCanceled(accountId, body.action === 'cancel');
        return NextResponse.json({ ok: true });
      case 'topup':
        if (!(TOPUP_CENTS as readonly unknown[]).includes(body.cents)) return refused();
        return NextResponse.json({
          url: await topupUrl(buyer, body.cents as number, body.autoRefill === true),
        });
      case 'portal':
        return NextResponse.json({ url: await portalUrl(accountId, buyer.siteUrl) });
      case 'refill': {
        const { on, below, cents } = body;
        if (
          typeof on !== 'boolean' ||
          !(REFILL_BELOW_MICROS as readonly unknown[]).includes(below) ||
          !(TOPUP_CENTS as readonly unknown[]).includes(cents)
        ) {
          return refused();
        }
        const { error } = await supabaseAdmin()
          .from('wallets')
          .update({
            auto_refill: on,
            refill_below_micros: below,
            refill_cents: cents,
            refill_failed_at: null,
            refill_started_at: null,
          })
          .eq('account_id', accountId);
        if (error) throw error;
        return NextResponse.json({ ok: true });
      }
      default:
        return refused();
    }
  } catch (err) {
    return answer(err);
  }
}
