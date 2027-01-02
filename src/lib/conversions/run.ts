import { supabaseAdmin } from '@/lib/flows/admin-client';
import { JOB_BUDGET_MS } from '@/lib/jobs/authorize';
import { connectErrorOf } from '@/lib/whatsapp/connect-error';
import { decrypt } from '@/lib/whatsapp/encryption';
import { MetaApiError } from '@/lib/whatsapp/meta-api';
import { sendConversion, type ConversionEvent } from './meta';

interface Claimed extends ConversionEvent {
  dataset_id: string | null;
  access_token: string | null;
  attempts: number;
}

/** Hours until the next try. After these the seven days of Meta are over. */
const WAIT_HOURS = [0.25, 1, 4, 12, 24, 24, 24, 24];

/** What becomes of an event, by what happened when it was sent. */
export function afterSending(
  err: unknown,
  attempts: number,
  now = Date.now(),
): { status: 'sent' | 'waiting' | 'failed' | 'unknown'; error: string | null; due_at?: string; sent_at?: string } {
  if (err === null) return { status: 'sent', error: null, sent_at: new Date(now).toISOString() };
  // No answer: it may have arrived.
  if (!(err instanceof MetaApiError)) return { status: 'unknown', error: 'unreachable' };
  const error = connectErrorOf(err);
  const hours = WAIT_HOURS[attempts - 1];
  if (error === 'other' || hours === undefined) return { status: 'failed', error };
  // A connection that was refused can be repaired by the business.
  return { status: 'waiting', error, due_at: new Date(now + hours * 3_600_000).toISOString() };
}

/** Sends what is due. */
export async function runConversions(): Promise<{ sent: number; other: number }> {
  const db = supabaseAdmin();
  const result = { sent: 0, other: 0 };
  const until = Date.now() + JOB_BUDGET_MS;
  while (Date.now() < until) {
    const { data, error } = await db.rpc('claim_conversions', { p_limit: 10 });
    if (error) throw error;
    const rows = (data ?? []) as Claimed[];
    if (rows.length === 0) break;
    await Promise.all(
      rows.map(async (row) => {
        let err: unknown = null;
        try {
          if (!row.access_token || !row.dataset_id) {
            throw new MetaApiError('not connected', { code: 190, httpStatus: 401 });
          }
          await sendConversion(row.dataset_id, decrypt(row.access_token), row);
        } catch (caught) {
          err = caught;
          console.error(`[conversions] ${row.id}:`, caught instanceof Error ? caught.message : caught);
        }
        const after = afterSending(err, row.attempts);
        if (after.status === 'sent') result.sent++;
        else result.other++;
        const saved = await db.from('conversion_events').update(after).eq('id', row.id);
        if (saved.error) throw saved.error;
      }),
    );
  }
  return result;
}
