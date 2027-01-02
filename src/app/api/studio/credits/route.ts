import { NextResponse } from 'next/server';
import { isUuid } from '@/lib/admin/data';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { CREDIT_PACKS } from '@/lib/studio/prices';

const t = getT('Studio');

/** Buys a pack from the balance. The same `id` buys once. */
export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('admin');
    const limit = await checkRateLimit(`studio:buy:${userId}`, RATE_LIMITS.adminAction);
    if (!limit.success) return rateLimitResponse(limit);
    const body = (await request.json().catch(() => null)) as { id?: unknown; credits?: unknown } | null;
    if (
      typeof body?.id !== 'string' ||
      !isUuid(body.id) ||
      !CREDIT_PACKS.some(({ credits }) => credits === body.credits)
    ) {
      return NextResponse.json({ error: t('errors.badRequest') }, { status: 400 });
    }
    const { data, error } = await supabaseAdmin().rpc('buy_credits', {
      p_account_id: accountId,
      p_credits: body.credits,
      p_ref: body.id,
    });
    if (error) throw error;
    if (data !== 'ok') {
      const problem = data === 'unknown' ? 'badRequest' : (data as string);
      return NextResponse.json({ error: t(`errors.${problem}`), problem }, { status: 409 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
