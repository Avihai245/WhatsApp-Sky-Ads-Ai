import { supabaseAdmin } from '@/lib/flows/admin-client';
import { getT } from '@/lib/i18n/translate';
import type { MessageKind } from './plans';

const t = getT('Billing.cannotSend');

export type SendBlock = 'plan' | 'balance' | 'suspended';

/** Why a business may not send. `message` is ready to show. */
export class CannotSendError extends Error {
  constructor(readonly reason: SendBlock) {
    super(t(reason));
    this.name = 'CannotSendError';
  }
}

export async function sendBlock(accountId: string): Promise<SendBlock | null> {
  const { data, error } = await supabaseAdmin().rpc('can_send', { p_account_id: accountId });
  if (error) throw error;
  return data === 'ok' ? null : (data as SendBlock);
}

/** Call before anything goes to Meta. */
export async function assertCanSend(accountId: string): Promise<void> {
  const reason = await sendBlock(accountId);
  if (reason) throw new CannotSendError(reason);
}

/**
 * Writes down the fee of a message Meta accepted. Never throws: the message
 * is out, and a failure here must not look like a failed send.
 */
export async function recordSent(
  accountId: string,
  wamid: string,
  kind: MessageKind,
): Promise<void> {
  const { error } = await supabaseAdmin().rpc('record_message_sent', {
    p_account_id: accountId,
    p_wamid: wamid,
    p_kind: kind,
  });
  if (error) console.error('[billing] a sent message was not recorded:', wamid, error.message);
}

/** Meta's report on a message. Throws, so the event is handled again. */
export async function recordOutcome(
  accountId: string,
  wamid: string,
  status: string,
): Promise<void> {
  const outcome =
    status === 'delivered' || status === 'read' || status === 'played'
      ? 'delivered'
      : status === 'failed'
        ? 'failed'
        : null;
  if (!outcome) return;
  const { error } = await supabaseAdmin().rpc('record_message_outcome', {
    p_account_id: accountId,
    p_wamid: wamid,
    p_outcome: outcome,
  });
  if (error) throw error;
}

export async function planIncludes(
  accountId: string,
  feature: 'flows' | 'ai' | 'api',
): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc('plan_includes', {
    p_account_id: accountId,
    p_feature: feature,
  });
  if (error) throw error;
  return data === true;
}

export async function hasContactRoom(accountId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc('has_contact_room', {
    p_account_id: accountId,
  });
  if (error) throw error;
  return data === true;
}
