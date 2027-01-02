import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { openDataset } from '@/lib/conversions/meta';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit, rateLimitResponse, RATE_LIMITS } from '@/lib/rate-limit';
import { connectErrorOf } from '@/lib/whatsapp/connect-error';
import { decrypt } from '@/lib/whatsapp/encryption';

const t = getT('Settings.conversions.errors');

/** Turns the reports to Meta on or off. */
export async function POST(request: Request) {
  try {
    const { accountId, userId } = await requireRole('admin');
    const limit = await checkRateLimit(`conversions:${userId}`, RATE_LIMITS.adminAction);
    if (!limit.success) return rateLimitResponse(limit);
    const body = (await request.json().catch(() => null)) as { enabled?: unknown; agreed?: unknown } | null;
    const db = supabaseAdmin();

    if (body?.enabled !== true) {
      const { error } = await db
        .from('conversion_settings')
        .update({ enabled: false })
        .eq('account_id', accountId);
      if (error) throw error;
      return NextResponse.json({ enabled: false });
    }

    if (body.agreed !== true) return NextResponse.json({ error: t('agree') }, { status: 400 });
    const { data: config, error: configError } = await db
      .from('whatsapp_config')
      .select('waba_id, access_token')
      .eq('account_id', accountId)
      .maybeSingle();
    if (configError) throw configError;
    if (!config?.waba_id) return NextResponse.json({ error: t('notConnected') }, { status: 409 });

    let datasetId: string;
    try {
      datasetId = await openDataset(config.waba_id, decrypt(config.access_token));
    } catch (err) {
      console.error('[conversions] no dataset:', err instanceof Error ? err.message : err);
      const problem = connectErrorOf(err);
      const known = problem === 'permission' || problem === 'expired' ? problem : 'failed';
      return NextResponse.json({ error: t(known) }, { status: 502 });
    }
    const { error } = await db.from('conversion_settings').upsert({
      account_id: accountId,
      enabled: true,
      waba_id: config.waba_id,
      dataset_id: datasetId,
      agreed_by: userId,
      agreed_at: new Date().toISOString(),
    });
    if (error) throw error;
    return NextResponse.json({ enabled: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
