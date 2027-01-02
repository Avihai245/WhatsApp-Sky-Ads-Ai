import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { deleteAccount } from '@/lib/account/delete-account';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit';

export const maxDuration = 60;

const t = getT('Api');

/** The password again, checked apart from the open login. */
async function passwordFits(email: string, password: string): Promise<boolean> {
  const { error } = await createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.signInWithPassword({ email, password });
  return !error;
}

/** Answers `done: false` when there is more to delete: ask again. */
export async function POST(request: Request) {
  try {
    const { supabase, userId, accountId } = await requireRole('owner');
    const limit = await checkRateLimit(`account:delete:${userId}`, { limit: 10, windowMs: 60_000 });
    if (!limit.success) return rateLimitResponse(limit);

    const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
    const { data } = await supabase.auth.getUser();
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password || !data.user?.email || !(await passwordFits(data.user.email, password))) {
      return NextResponse.json({ error: t('account.delete.wrongPassword') }, { status: 403 });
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
