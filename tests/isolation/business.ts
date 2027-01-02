// Creates a complete business: a real sign-up through Supabase Auth plus
// at least one row in every table that holds customer data. Everything it
// writes carries `marker`, so a leak shows up as that text in another
// business's response.

import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { generateApiKey } from '@/lib/api-keys/keys';
import { API_SCOPES } from '@/lib/api-keys/scopes';
import { encrypt } from '@/lib/whatsapp/encryption';

export const SUPABASE_URL =
  process.env.ISOLATION_SUPABASE_URL ?? 'http://127.0.0.1:54321';

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; see tests/isolation/README.md`);
  return value;
}

// This suite creates and deletes rows, so it must never be pointed at a
// real project.
if (!['127.0.0.1', 'localhost'].includes(new URL(SUPABASE_URL).hostname)) {
  throw new Error('The isolation suite only runs against a local Supabase');
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const ANON_KEY = requiredEnv('ISOLATION_ANON_KEY');
export const admin: SupabaseClient = createClient(
  SUPABASE_URL,
  requiredEnv('ISOLATION_SERVICE_ROLE_KEY'),
  noSession,
);

export interface Business {
  marker: string;
  email: string;
  password: string;
  userId: string;
  accountId: string;
  apiKey: string;
  mediaPath: string;
  /** Signed in as the owner; every query goes through RLS. */
  client: SupabaseClient;
  /** table name -> how to find this business's row in it */
  rows: Record<string, { column: string; value: string }>;
}

export async function createBusiness(label: string): Promise<Business> {
  const marker = `secret-${label}-${randomUUID().slice(0, 8)}`;
  const email = `${marker}@isolation.test`;
  const password = randomUUID();

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: marker },
  });
  if (error || !created.user) throw new Error(`sign-up failed: ${error?.message}`);
  const userId = created.user.id;

  const client = createClient(SUPABASE_URL, ANON_KEY, noSession);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;

  const profile = await admin
    .from('profiles')
    .select('account_id')
    .eq('user_id', userId)
    .single();
  if (profile.error) throw profile.error;
  const accountId = profile.data.account_id as string;
  await admin.from('accounts').update({ name: marker }).eq('id', accountId);

  const rows: Business['rows'] = {
    accounts: { column: 'id', value: accountId },
    profiles: { column: 'user_id', value: userId },
  };

  const add = async (table: string, row: Record<string, unknown>, column = 'id') => {
    const res = await admin.from(table).insert(row).select(column).single();
    if (res.error) throw new Error(`seeding ${table}: ${res.error.message}`);
    const value = (res.data as unknown as Record<string, string>)[column];
    rows[table] = { column, value };
    return value;
  };
  const owned = { account_id: accountId, user_id: userId };
  const made = { account_id: accountId, created_by: userId };
  const phone = `1555${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

  // Made by the database together with the account. On Business, so that
  // everything below is allowed.
  const plan = await admin
    .from('subscriptions')
    .update({ plan: 'business', status: 'active', stripe_customer_id: `cus_${marker}` })
    .eq('account_id', accountId);
  if (plan.error) throw plan.error;
  await admin.from('wallets').update({ card_label: marker }).eq('account_id', accountId);
  rows.subscriptions = { column: 'account_id', value: accountId };
  rows.wallets = { column: 'account_id', value: accountId };
  const ticketId = await add('support_tickets', { ...made, subject: marker });
  await add('support_messages', { ticket_id: ticketId, author_id: userId, body: marker });
  await add('admin_log', { actor: marker, action: 'plan', account_id: accountId });
  await add('admin_sessions', { user_id: userId, email, token_hash: marker });
  await add('wallet_entries', {
    account_id: accountId,
    kind: 'adjustment',
    amount_micros: 0,
    ref: marker,
  });
  await add('credit_entries', { account_id: accountId, kind: 'adjustment', amount: 0, ref: marker, note: marker });
  await add('studio_images', {
    ...made,
    id: randomUUID(),
    prompt: marker,
    shape: 'square',
    quality: 'fast',
    credits: 1,
    status: 'failed',
    problem: 'failed',
  });
  await add(
    'message_charges',
    { account_id: accountId, wamid: `wamid.charge.${marker}`, kind: 'reply' },
    'wamid',
  );
  await add('payments', {
    id: `pi_${marker}`,
    account_id: accountId,
    kind: 'topup',
    amount_cents: 1000,
    live: false,
    paid_at: new Date().toISOString(),
  });
  await add('platform_settings', { key: marker, value: marker }, 'key');

  const contact = await add('contacts', { ...owned, phone, name: marker });
  const conversation = await add('conversations', {
    ...owned,
    contact_id: contact,
    last_message_text: marker,
  });
  const message = await add('messages', {
    conversation_id: conversation,
    sender_type: 'customer',
    content_type: 'text',
    content_text: marker,
    message_id: `wamid.${marker}`,
  });
  await add('message_reactions', {
    message_id: message,
    conversation_id: conversation,
    actor_type: 'customer',
    emoji: '👍',
  });
  await add('contact_notes', { ...owned, contact_id: contact, note_text: marker });
  const tag = await add('tags', { ...owned, name: marker });
  await add('contact_tags', { contact_id: contact, tag_id: tag });
  const field = await add('custom_fields', { ...owned, field_name: marker });
  await add('contact_custom_values', {
    contact_id: contact,
    custom_field_id: field,
    value: marker,
  });
  const pipeline = await add('pipelines', { ...owned, name: marker });
  const stage = await add('pipeline_stages', { pipeline_id: pipeline, name: marker });
  await add('deals', {
    ...owned,
    pipeline_id: pipeline,
    stage_id: stage,
    contact_id: contact,
    title: marker,
  });
  await add(
    'ad_clicks',
    { contact_id: contact, account_id: accountId, clid: marker, waba_id: marker, clicked_at: new Date().toISOString() },
    'contact_id',
  );
  await add('conversion_settings', { account_id: accountId, waba_id: marker }, 'account_id');
  await add('conversion_events', {
    account_id: accountId,
    deal_id: rows.deals.value,
    event: 'lead',
    clid: marker,
    waba_id: marker,
  });
  await add('message_templates', {
    ...owned,
    name: marker.replaceAll('-', '_'),
    body_text: marker,
    status: 'APPROVED',
  });
  const broadcast = await add('broadcasts', {
    ...owned,
    name: marker,
    template_name: marker,
  });
  await add('broadcast_recipients', { broadcast_id: broadcast, contact_id: contact });
  const automation = await add('automations', {
    ...owned,
    name: marker,
    trigger_type: 'new_message_received',
  });
  const step = await add('automation_steps', {
    automation_id: automation,
    step_type: 'send_message',
    step_config: { text: marker },
    position: 0,
  });
  await add('automation_logs', {
    ...owned,
    automation_id: automation,
    trigger_event: marker,
    status: 'success',
  });
  await add('automation_pending_executions', {
    ...owned,
    automation_id: automation,
    contact_id: contact,
    parked_step_id: step,
    next_step_position: 1,
    run_at: '2099-01-01T00:00:00Z',
  });
  const flow = await add('flows', { ...owned, name: marker, trigger_type: 'manual' });
  await add('flow_nodes', {
    flow_id: flow,
    node_key: 'start',
    node_type: 'start',
    config: { note: marker },
  });
  const run = await add('flow_runs', { ...owned, flow_id: flow, contact_id: contact });
  await add('flow_run_events', {
    flow_run_id: run,
    event_type: 'started',
    payload: { marker },
  });
  await add('quick_replies', { ...owned, title: marker, content_text: marker });
  await add('notifications', {
    ...owned,
    type: 'conversation_assigned',
    conversation_id: conversation,
    title: marker,
  });
  await add('member_presence', owned, 'user_id');
  await add('pending_message_statuses', {
    account_id: accountId,
    wamid: `wamid.pending.${marker}`,
    status: 'sent',
  });
  await add('webhook_events', { raw_body: marker, signature: marker });
  await add(
    'rate_limits',
    { key: marker, hits: 1, reset_at: '2099-01-01T00:00:00Z' },
    'key',
  );
  await add('ai_configs', {
    ...made,
    provider: 'anthropic',
    model: marker,
    api_key: encrypt(marker),
  });
  const doc = await add('ai_knowledge_documents', {
    ...made,
    title: marker,
    content: marker,
  });
  await add('ai_knowledge_chunks', {
    document_id: doc,
    account_id: accountId,
    content: marker,
  });
  await add('ai_usage_log', {
    account_id: accountId,
    mode: 'draft',
    provider: 'anthropic',
    model: marker,
  });
  await add('webhook_endpoints', {
    ...made,
    url: `https://example.com/${marker}`,
    secret: encrypt(marker),
  });
  await add('whatsapp_config', {
    ...owned,
    phone_number_id: marker,
    waba_id: marker,
    access_token: encrypt(marker),
    status: 'connected',
  });
  await add('account_invitations', {
    account_id: accountId,
    created_by_user_id: userId,
    token_hash: randomUUID(),
    role: 'agent',
    label: marker,
    expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  });
  const key = generateApiKey();
  await add('api_keys', {
    ...made,
    name: marker,
    key_prefix: key.prefix,
    key_hash: key.hash,
    scopes: [...API_SCOPES],
  });

  const mediaPath = `account-${accountId}/${randomUUID()}.png`;
  const upload = await admin.storage
    .from('chat-media')
    .upload(mediaPath, Buffer.from(marker), { contentType: 'image/png' });
  if (upload.error) throw upload.error;

  return {
    marker,
    email,
    password,
    userId,
    accountId,
    apiKey: key.plaintext,
    mediaPath,
    client,
    rows,
  };
}

/** Every row of a business, for before/after comparison. */
export async function snapshot(business: Business): Promise<Record<string, unknown>> {
  const entries = await Promise.all(
    Object.entries(business.rows).map(async ([table, { column, value }]) => {
      const res = await admin.from(table).select('*').eq(column, value).maybeSingle();
      if (res.error) throw new Error(`reading ${table}: ${res.error.message}`);
      return [table, res.data] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/** Every table and view the data API exposes, straight from the database. */
export async function exposedTables(): Promise<string[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
    headers: {
      apikey: requiredEnv('ISOLATION_SERVICE_ROLE_KEY'),
      authorization: `Bearer ${requiredEnv('ISOLATION_SERVICE_ROLE_KEY')}`,
    },
  });
  if (!res.ok) throw new Error(`reading the API description: ${res.status}`);
  const spec = (await res.json()) as { definitions: Record<string, unknown> };
  return Object.keys(spec.definitions).sort();
}

export async function deleteBusiness(business: Business): Promise<void> {
  await admin.storage.from('chat-media').remove([business.mediaPath]);
  await admin.from('webhook_events').delete().eq('raw_body', business.marker);
  await admin.from('rate_limits').delete().eq('key', business.marker);
  await admin.from('platform_settings').delete().eq('key', business.marker);
  await admin.from('payments').delete().eq('id', `pi_${business.marker}`);
  await admin.from('admin_log').delete().eq('actor', business.marker);
  await admin.from('accounts').delete().eq('id', business.accountId);
  await admin.auth.admin.deleteUser(business.userId);
}
