import { NextResponse } from 'next/server';
import { deleteAccount } from '@/lib/account/delete-account';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { signedInRecently } from '@/lib/auth/recent-sign-in';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit';

export const maxDuration = 60;

const t = getT('Api');

/**
 * Asks for a fresh proof of who this is, which the page gets with a code by
 * email. Answers `done: false` when there is more to delete: ask again.
 */
export async function POST() {
  try {
    const { supabase, userId, accountId } = await requireRole('owner');
    const limit = await checkRateLimit(`account:delete:${userId}`, { limit: 10, windowMs: 60_000 });
    if (!limit.success) return rateLimitResponse(limit);

    if (!(await signedInRecently(supabase))) {
      return NextResponse.json({ error: t('account.delete.confirmAgain') }, { status: 403 });
    }

    try {
      return NextResponse.json({ done: await deleteAccount(accountId, userId) });
    } catch (err) {
      console.error(`[account] ${accountId} could not be deleted:`, err);
      return NextResponse.json({ error: t('account.delete.failed') }, { status: 500 });
    }
  } catch (err) {
    return toErrorResponse(err);
  }
}
