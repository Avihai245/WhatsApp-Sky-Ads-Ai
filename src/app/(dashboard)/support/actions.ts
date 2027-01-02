'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/components/action-form';
import { requireRole } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getT } from '@/lib/i18n/translate';
import { checkRateLimit } from '@/lib/rate-limit';

const t = getT('Support');

/** A new question, or one more message in a question that was asked. */
export async function ask(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { supabase, accountId, userId } = await requireRole('viewer');
  const body = String(form.get('body') ?? '').trim().slice(0, 5000);
  const subject = String(form.get('subject') ?? '').trim().slice(0, 150);
  const existing = form.get('id');
  if (!body) return { error: t('empty') };
  if (!existing && subject.length < 3) return { error: t('noSubject') };
  if (!(await checkRateLimit(`support:${userId}`, { limit: 10, windowMs: 3_600_000 })).success) {
    return { error: t('tooMany') };
  }
  const db = supabaseAdmin();
  let id: string;
  if (existing) {
    // Read as the person, so only a question of their own business is found.
    const { data, error } = await supabase
      .from('support_tickets')
      .select('id')
      .eq('id', String(existing))
      .eq('account_id', accountId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { error: t('failed') };
    id = data.id;
  } else {
    const { data, error } = await db
      .from('support_tickets')
      .insert({ account_id: accountId, created_by: userId, subject })
      .select('id')
      .single();
    if (error) throw error;
    id = data.id;
  }
  const { error } = await db
    .from('support_messages')
    .insert({ ticket_id: id, author_id: userId, body });
  if (error) {
    // No question without its text: the person will send it again.
    if (!existing) await db.from('support_tickets').delete().eq('id', id);
    throw error;
  }
  if (existing) {
    const { error: statusError } = await db
      .from('support_tickets')
      .update({ status: 'waiting', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (statusError) throw statusError;
  }
  revalidatePath('/support');
  return { ok: t('sent') };
}
