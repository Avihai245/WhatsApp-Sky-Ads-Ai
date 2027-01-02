import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { assertCanSend, CannotSendError } from '@/lib/billing/messages';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';

const t = getT('Api');

/**
 * Starts a broadcast, continues one that stopped, or (`retry_failed`) tries
 * the failed recipients again. The worker does the sending.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { accountId, userId } = await requireRole('agent');
    const limit = await checkRateLimit(`broadcast-start:${userId}`, RATE_LIMITS.broadcast);
    if (!limit.success) return rateLimitResponse(limit);

    const { id } = await params;
    await assertCanSend(accountId);
    const body = await request.json().catch(() => ({}));
    const { data: waiting, error } = await supabaseAdmin().rpc('start_broadcast', {
      p_broadcast_id: id,
      p_account_id: accountId,
      p_retry_failed: body?.retry_failed === true,
    });
    if (error) throw error;
    if (waiting === null) {
      return NextResponse.json({ error: t('common.notFound') }, { status: 404 });
    }
    if (waiting === 0) {
      return NextResponse.json({ error: t('broadcast.nothingToSend') }, { status: 400 });
    }
    return NextResponse.json({ waiting }, { status: 202 });
  } catch (error) {
    if (error instanceof CannotSendError) {
      return NextResponse.json({ error: error.message }, { status: 402 });
    }
    return toErrorResponse(error);
  }
}
