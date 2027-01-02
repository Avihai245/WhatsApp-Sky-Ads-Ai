import type { SupabaseClient } from '@supabase/supabase-js';
import { findExistingContact } from './dedupe';

export type StoppedBy = 'contact' | 'whatsapp' | 'team';

/** Meta: the person stopped marketing messages from this business. */
export const MARKETING_STOPPED_CODE = 131050;

const STOP_WORDS = new Set([
  'הסר', 'הסירו', 'הסרה', 'להסרה', 'להסיר', 'הסר אותי', 'הסירו אותי', 'תסירו אותי',
  'הסר מהרשימה', 'הסירו אותי מהרשימה', 'הפסק', 'הפסיקו', 'הפסקת דיוור', 'עצור',
  'stop', 'stop all', 'stopall', 'stop promotions', 'unsubscribe', 'opt out', 'optout', 'remove me',
]);

/**
 * Only when it is the whole message: "תפסיקו לשלוח לי לבית, אני בעבודה" is
 * not a request to leave the list.
 */
export function asksToStop(text: string | null | undefined): boolean {
  const words = (text ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return STOP_WORDS.has(words);
}

export async function stopMarketing(
  db: SupabaseClient,
  accountId: string,
  contactId: string,
  by: StoppedBy,
  at: string,
) {
  const { error } = await db
    .from('contacts')
    .update({ marketing_stopped_at: at, marketing_stopped_by: by })
    .eq('id', contactId)
    .eq('account_id', accountId)
    .is('marketing_stopped_at', null);
  if (error) console.error('[marketing-stop] could not be saved:', error.message);
}

export interface MarketingPreference {
  wa_id?: string;
  user_id?: string;
  category?: string;
  value?: string;
  timestamp?: number | string;
}

/** The person used "stop" or "resume" in WhatsApp's own menu. */
export async function applyMarketingPreferences(
  db: SupabaseClient,
  accountId: string,
  preferences: MarketingPreference[],
) {
  for (const { category, value, timestamp, ...who } of preferences) {
    if (category !== 'marketing_messages') continue;
    const contactId = await contactOf(db, accountId, who);
    if (!contactId) continue;
    const seconds = Number(timestamp);
    const at = new Date(Number.isFinite(seconds) ? seconds * 1000 : Date.now()).toISOString();
    if (value === 'stop') {
      await stopMarketing(db, accountId, contactId, 'whatsapp', at);
    } else if (value === 'resume') {
      // Deliveries can come out of order: a newer stop stays.
      const { error } = await db
        .from('contacts')
        .update({ marketing_stopped_at: null, marketing_stopped_by: null })
        .eq('id', contactId)
        .eq('account_id', accountId)
        .lte('marketing_stopped_at', at);
      if (error) console.error('[marketing-stop] could not be cleared:', error.message);
    }
  }
}

export async function contactOf(
  db: SupabaseClient,
  accountId: string,
  who: { wa_id?: string; user_id?: string },
): Promise<string | null> {
  if (who.user_id) {
    const { data } = await db
      .from('contacts')
      .select('id')
      .eq('account_id', accountId)
      .eq('wa_user_id', who.user_id)
      .maybeSingle();
    if (data) return data.id;
  }
  if (!who.wa_id) return null;
  return (await findExistingContact(db, accountId, who.wa_id))?.id ?? null;
}
