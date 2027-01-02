'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getBaseUrl } from '@/lib/site-url';
import { headers } from 'next/headers';
import { closeAdminSession, openAdmin, requireAdmin, sendAdminCode } from '@/lib/admin/session';
import { logAdmin } from '@/lib/admin/log';
import { accountBilling } from '@/lib/billing/checkout';
import { isPlanId, MICROS, overLimit } from '@/lib/billing/plans';
import { connectStripe, disconnectStripe, StripeSetupError } from '@/lib/billing/stripe-setup';
import { connectOpenAi, disconnectOpenAi } from '@/lib/studio/openai';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getT } from '@/lib/i18n/translate';

const t = getT('Admin');

/** What a form shows after it was sent. */
export interface Result {
  ok?: string;
  error?: string;
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

export async function sendCode(): Promise<Result> {
  return (await sendAdminCode()) ? { ok: t('unlock.sent') } : { error: t('unlock.notSent') };
}

export async function unlock(_: Result, form: FormData): Promise<Result> {
  const code = text(form, 'code').replace(/\D/g, '');
  if (!(await openAdmin(code))) return { error: t('unlock.wrong') };
  redirect('/admin');
}

export async function lock(): Promise<void> {
  const { email, sessionId } = await requireAdmin();
  await closeAdminSession(sessionId);
  await logAdmin(email, 'closed');
  redirect('/dashboard');
}

export async function endSession(form: FormData): Promise<void> {
  const { email } = await requireAdmin();
  await closeAdminSession(text(form, 'id'));
  await logAdmin(email, 'session_ended');
  revalidatePath('/admin/security');
}

/** Everything that changes a business from here. */
export async function changeAccount(_: Result, form: FormData): Promise<Result> {
  const { email } = await requireAdmin();
  const id = text(form, 'id');
  const action = text(form, 'action');
  const db = supabaseAdmin();
  const billing = await accountBilling(id);
  if (!billing) return { error: t('notFound') };
  const subscription = (values: Record<string, unknown>) =>
    db
      .from('subscriptions')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('account_id', id);

  let details: Record<string, unknown> = {};
  let error: unknown = null;
  switch (action) {
    case 'credit': {
      const dollars = Number(text(form, 'amount'));
      const note = text(form, 'note').slice(0, 300);
      if (!Number.isFinite(dollars) || dollars === 0 || Math.abs(dollars) > 1000) {
        return { error: t('customer.badAmount') };
      }
      if (note.length < 3) return { error: t('customer.noReason') };
      details = { dollars, note };
      ({ error } = await db.rpc('credit_wallet', {
        p_account_id: id,
        p_kind: 'adjustment',
        p_micros: Math.round(dollars * MICROS),
        // Sent twice, the same form counts once.
        p_ref: `admin:${text(form, 'ref')}`,
        p_note: note,
      }));
      break;
    }
    case 'credits': {
      const amount = Number(text(form, 'amount'));
      const note = text(form, 'note').slice(0, 300);
      if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 10_000) {
        return { error: t('customer.badCredits') };
      }
      if (billing.credits + amount < 0) return { error: t('customer.fewCredits') };
      if (note.length < 3) return { error: t('customer.noReason') };
      details = { credits: amount, note };
      ({ error } = await db.rpc('change_credits', {
        p_account_id: id,
        p_kind: 'adjustment',
        p_amount: amount,
        p_ref: `admin:${text(form, 'ref')}`,
        p_note: note,
      }));
      break;
    }
    case 'trial': {
      if (billing.paying) return { error: t('customer.paysAlready') };
      const from = Math.max(Date.now(), Date.parse(billing.trialEndsAt));
      const until = new Date(from + 14 * 86_400_000).toISOString();
      details = { until };
      ({ error } = await subscription({ status: 'trialing', trial_ends_at: until }));
      break;
    }
    case 'plan': {
      const plan = text(form, 'plan');
      if (!isPlanId(plan)) return { error: t('notFound') };
      if (billing.paying) return { error: t('customer.paysAlready') };
      if (overLimit(billing.usage, plan).length > 0) return { error: t('customer.overLimit') };
      details = { plan };
      ({ error } = await subscription({ plan, status: 'active', past_due_since: null }));
      break;
    }
    case 'suspend':
    case 'unsuspend':
      ({ error } = await subscription({
        suspended_at: action === 'suspend' ? new Date().toISOString() : null,
      }));
      break;
    default:
      return { error: t('notFound') };
  }
  if (error) throw error;
  await logAdmin(email, action, id, details);
  revalidatePath(`/admin/customers/${id}`);
  return { ok: t('saved') };
}

export async function answerTicket(_: Result, form: FormData): Promise<Result> {
  const { userId, email } = await requireAdmin();
  const id = text(form, 'id');
  const body = text(form, 'body').slice(0, 5000);
  const close = form.get('close') === 'true';
  if (!body && !close) return { error: t('support.empty') };
  const db = supabaseAdmin();
  const { data: ticket, error } = await db
    .from('support_tickets')
    .update({ status: close ? 'closed' : 'answered', updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('account_id, created_by, subject')
    .maybeSingle();
  if (error) throw error;
  if (!ticket) return { error: t('notFound') };
  if (body) {
    const { error: saveError } = await db
      .from('support_messages')
      .insert({ ticket_id: id, author_id: userId, from_us: true, body });
    if (saveError) throw saveError;
    if (ticket.created_by) {
      const { error: noticeError } = await db.from('notifications').insert({
        account_id: ticket.account_id,
        user_id: ticket.created_by,
        type: 'support_answered',
        title: 'Your question was answered',
        body: ticket.subject,
      });
      if (noticeError) throw noticeError;
    }
  }
  await logAdmin(email, close ? 'ticket_closed' : 'ticket_answered', ticket.account_id);
  revalidatePath('/admin/support');
  return { ok: t('saved') };
}

export async function saveStripe(_: Result, form: FormData): Promise<Result> {
  const { email } = await requireAdmin();
  const disconnect = form.get('disconnect') === 'true';
  try {
    if (disconnect) {
      await disconnectStripe();
    } else {
      const request = new Request('https://local', { headers: await headers() });
      await connectStripe(text(form, 'key'), getBaseUrl(request));
    }
  } catch (err) {
    if (err instanceof StripeSetupError) {
      return { error: t(`payments.problems.${err.problem}`, { detail: err.detail }) };
    }
    console.error('[admin] Stripe was not connected:', err);
    return { error: t('payments.problems.failed') };
  }
  await logAdmin(email, disconnect ? 'stripe_disconnected' : 'stripe_connected');
  revalidatePath('/admin/payments');
  return { ok: t('saved') };
}

export async function saveOpenAi(_: Result, form: FormData): Promise<Result> {
  const { email } = await requireAdmin();
  const disconnect = form.get('disconnect') === 'true';
  if (disconnect) {
    await disconnectOpenAi();
  } else {
    const problem = await connectOpenAi(text(form, 'key'));
    if (problem) return { error: t(`studio.problems.${problem}`) };
  }
  await logAdmin(email, disconnect ? 'openai_disconnected' : 'openai_connected');
  revalidatePath('/admin/studio');
  return { ok: t('saved') };
}
