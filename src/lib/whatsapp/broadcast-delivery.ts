// Delivers a broadcast. Runs in /api/jobs/broadcast, once a minute for every
// running broadcast and once more when one is started, until nobody is left.
// Any number of copies can run together: a recipient is claimed in the
// database by exactly one of them.

import type { SupabaseClient } from '@supabase/supabase-js';
import { recordSent, sendBlock } from '@/lib/billing/messages';
import { templateKind } from '@/lib/billing/plans';
import { JOB_BUDGET_MS } from '@/lib/jobs/authorize';
import { decrypt } from '@/lib/whatsapp/encryption';
import { MetaApiError, sendTemplateMessage } from '@/lib/whatsapp/meta-api';
import {
  isRecipientNotAllowedError,
  isValidE164,
  phoneVariants,
  sanitizePhoneForMeta,
} from '@/lib/whatsapp/phone-utils';
import { resolveTemplateRow } from '@/lib/whatsapp/template-body';

/** Taken from the database at a time. */
const CLAIM_SIZE = 50;
/** Sent side by side. Meta allows 80 messages a second for each number. */
const CONCURRENCY = 10;

/** Meta asks to slow down. Nothing was sent, so the recipient can wait. */
const SLOW_DOWN_CODES = new Set([4, 80007, 130429, 131056, 133016]);
/** The connection itself is refused, so every other recipient would fail too. */
const CONNECTION_CODES = new Set([10, 190, 200, 131031, 131042, 133010]);

export type DeliveryResult =
  | { status: 'not_running' }
  | { status: 'paused'; reason: PauseReason }
  | { status: 'more' | 'finished'; sent: number; failed: number };

interface Claimed {
  recipient_id: string;
  phone: string | null;
  params: unknown;
  stopped: boolean;
}

type PauseReason = 'connection' | 'balance' | 'plan';
type Stop = 'slow_down' | PauseReason;

export async function deliverBroadcast(
  db: SupabaseClient,
  broadcastId: string,
  deadline: number = Date.now() + JOB_BUDGET_MS,
): Promise<DeliveryResult> {
  const { data: broadcast, error } = await db
    .from('broadcasts')
    .select('id, account_id, status, template_name, template_language, header_media_url')
    .eq('id', broadcastId)
    .maybeSingle();
  if (error) throw error;
  if (!broadcast || broadcast.status !== 'sending') return { status: 'not_running' };

  const accountId = broadcast.account_id as string;
  const { data: config } = await db
    .from('whatsapp_config')
    .select('phone_number_id, access_token')
    .eq('account_id', accountId)
    .maybeSingle();
  const template = await resolveTemplateRow(
    db,
    accountId,
    broadcast.template_name,
    broadcast.template_language,
  );
  if (!config || template.malformed) return pause(db, broadcastId, 'connection');

  const kind = templateKind(template.row?.category);
  const accessToken = decrypt(config.access_token);
  const headerMediaUrl = broadcast.header_media_url || undefined;
  let sent = 0;
  let failed = 0;
  let stop: Stop | null = null;

  const fail = async (id: string, message: string) => {
    failed++;
    await mark(db, id, { status: 'failed', error_message: message });
  };

  const deliver = async (recipient: Claimed) => {
    if (stop) return release(db, [recipient.recipient_id]);
    if (recipient.stopped && kind === 'marketing') {
      return fail(recipient.recipient_id, 'sky:stopped');
    }
    const phone = sanitizePhoneForMeta(recipient.phone ?? '');
    if (!isValidE164(phone)) return fail(recipient.recipient_id, 'sky:no_phone');

    let lastError = '';
    for (const to of phoneVariants(phone)) {
      try {
        const { messageId } = await sendTemplateMessage({
          phoneNumberId: config.phone_number_id,
          accessToken,
          to,
          accountId,
          templateName: broadcast.template_name,
          language: template.language,
          template: template.row ?? undefined,
          params: Array.isArray(recipient.params) ? recipient.params.map(String) : [],
          messageParams: headerMediaUrl ? { headerMediaUrl } : undefined,
        });
        sent++;
        await recordSent(accountId, messageId, kind);
        return mark(db, recipient.recipient_id, {
          status: 'sent',
          sent_at: new Date().toISOString(),
          whatsapp_message_id: messageId,
          error_message: null,
        });
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        const reason = stopReason(err);
        if (reason) {
          stop = reason;
          return release(db, [recipient.recipient_id]);
        }
        if (!isRecipientNotAllowedError(lastError)) break;
      }
    }
    return fail(recipient.recipient_id, lastError);
  };

  while (!stop && Date.now() < deadline) {
    stop = await blocked(accountId);
    if (stop) break;
    const { data, error: claimError } = await db.rpc('claim_broadcast_recipients', {
      p_broadcast_id: broadcastId,
      p_limit: CLAIM_SIZE,
    });
    if (claimError) throw claimError;
    const claimed = (data ?? []) as Claimed[];
    if (claimed.length === 0) break;

    for (let i = 0; i < claimed.length; i += CONCURRENCY) {
      if (Date.now() >= deadline) {
        await release(db, claimed.slice(i).map((r) => r.recipient_id));
        break;
      }
      // The balance can run out in the middle. Whoever is left is given back.
      if (i > 0) stop ??= await blocked(accountId);
      await Promise.all(claimed.slice(i, i + CONCURRENCY).map(deliver));
    }
  }

  const reason = stop as Stop | null;
  if (reason && reason !== 'slow_down') return pause(db, broadcastId, reason);
  const { data: status, error: finishError } = await db.rpc('finish_broadcast', {
    p_broadcast_id: broadcastId,
  });
  if (finishError) throw finishError;
  return { status: status === 'sending' ? 'more' : 'finished', sent, failed };
}

function stopReason(err: unknown): Stop | null {
  if (!(err instanceof MetaApiError)) return null;
  if (err.httpStatus === 429 || SLOW_DOWN_CODES.has(err.code ?? 0)) return 'slow_down';
  if (err.httpStatus === 401 || CONNECTION_CODES.has(err.code ?? 0)) return 'connection';
  return null;
}

async function blocked(accountId: string): Promise<PauseReason | null> {
  const reason = await sendBlock(accountId);
  return reason === 'suspended' ? 'plan' : reason;
}

async function pause(
  db: SupabaseClient,
  id: string,
  reason: PauseReason,
): Promise<DeliveryResult> {
  const { error } = await db
    .from('broadcasts')
    .update({ status: 'paused', pause_reason: reason })
    .eq('id', id)
    .eq('status', 'sending');
  if (error) throw error;
  return { status: 'paused', reason };
}

async function release(db: SupabaseClient, ids: string[]) {
  const { error } = await db.rpc('release_broadcast_recipients', { p_ids: ids });
  if (error) throw error;
}

/** Only from `pending`: Meta may already have reported "delivered". */
async function mark(db: SupabaseClient, id: string, values: Record<string, unknown>) {
  const { error } = await db
    .from('broadcast_recipients')
    .update(values)
    .eq('id', id)
    .eq('status', 'pending');
  // The message is out. Left pending it turns into "interrupted", never into a
  // second message.
  if (error) console.error('[broadcast] could not record a result:', error.message);
}
