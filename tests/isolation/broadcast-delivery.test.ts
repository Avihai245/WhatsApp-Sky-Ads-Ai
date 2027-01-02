// The broadcast worker against the real database, with Meta replaced.

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { deliverBroadcast } from '@/lib/whatsapp/broadcast-delivery';
import { encrypt } from '@/lib/whatsapp/encryption';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

let b: Business;
let other: Business;
let sentTo: string[] = [];
let answer: (to: string) => Response | Promise<Response>;
const realFetch = globalThis.fetch;

const ok = () => Response.json({ messages: [{ id: `wamid.${crypto.randomUUID()}` }] });
const metaError = (code: number, status = 400) =>
  Response.json({ error: { message: `meta ${code}`, code } }, { status });

beforeAll(async () => {
  [b, other] = await Promise.all([createBusiness('sender'), createBusiness('bystander')]);
  await admin.from('whatsapp_config').delete().eq('account_id', b.accountId);
  const config = await admin.from('whatsapp_config').insert({
    account_id: b.accountId,
    user_id: b.userId,
    phone_number_id: `pn-${b.marker}`,
    access_token: encrypt('token'),
    status: 'connected',
  });
  if (config.error) throw config.error;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).startsWith('https://graph.facebook.com/')) return realFetch(input, init);
    const { to } = JSON.parse(String(init?.body));
    const res = await answer(to);
    if (res.ok) sentTo.push(to);
    return res;
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await Promise.all([deleteBusiness(b), deleteBusiness(other)]);
});

const setBalance = (micros: number) =>
  admin
    .from('wallets')
    .update({ balance_micros: micros, held_micros: 0 })
    .eq('account_id', b.accountId);

beforeEach(async () => {
  sentTo = [];
  answer = ok;
  await setBalance(100_000_000);
});

let serial = 0;
async function makeBroadcast(people: number, status = 'sending') {
  const { data: contacts, error } = await admin
    .from('contacts')
    .insert(
      Array.from({ length: people }, () => ({
        account_id: b.accountId,
        user_id: b.userId,
        phone: `97250${String(++serial).padStart(7, '0')}`,
      })),
    )
    .select('id');
  if (error) throw error;
  const made = await admin
    .from('broadcasts')
    .insert({
      account_id: b.accountId,
      user_id: b.userId,
      name: 'test',
      template_name: 'hello',
      template_language: 'en_US',
      status,
    })
    .select('id')
    .single();
  if (made.error) throw made.error;
  const id = made.data.id as string;
  const rows = await admin
    .from('broadcast_recipients')
    .insert(contacts.map((c) => ({ broadcast_id: id, contact_id: c.id, template_params: [] })));
  if (rows.error) throw rows.error;
  return id;
}

async function state(id: string) {
  const [broadcast, recipients] = await Promise.all([
    admin.from('broadcasts').select('status, pause_reason, sent_count, failed_count').eq('id', id).single(),
    admin.from('broadcast_recipients').select('status, claimed_at, error_message').eq('broadcast_id', id),
  ]);
  const count = (s: string) => recipients.data!.filter((r) => r.status === s).length;
  return {
    ...broadcast.data!,
    pending: count('pending'),
    sent: count('sent'),
    failed: count('failed'),
    rows: recipients.data!,
  };
}

describe('delivery', () => {
  it('pauses when the balance runs out, and continues after a top-up', async () => {
    const id = await makeBroadcast(30);
    await setBalance(250_000); // 12 marketing messages and a half
    expect(await deliverBroadcast(admin, id)).toEqual({ status: 'paused', reason: 'balance' });
    // Checked before every ten.
    expect(await state(id)).toMatchObject({
      status: 'paused', pause_reason: 'balance', sent: 20, pending: 10, failed: 0,
    });
    await setBalance(100_000_000);
    await admin.rpc('start_broadcast', { p_broadcast_id: id, p_account_id: b.accountId });
    await deliverBroadcast(admin, id);
    expect(sentTo).toHaveLength(30);
  });

  it('messages everyone once when several workers run together', async () => {
    const id = await makeBroadcast(130);
    await Promise.all([1, 2, 3, 4].map(() => deliverBroadcast(admin, id)));
    expect(sentTo).toHaveLength(130);
    expect(new Set(sentTo).size).toBe(130);
    expect(await state(id)).toMatchObject({ status: 'sent', sent: 130, sent_count: 130, pending: 0 });
  });

  it('keeps people waiting when Meta asks to slow down, and reaches them later', async () => {
    const id = await makeBroadcast(25);
    let calls = 0;
    answer = () => (++calls > 12 ? metaError(130429) : ok());
    expect(await deliverBroadcast(admin, id)).toMatchObject({ status: 'more', failed: 0 });
    const half = await state(id);
    expect(half).toMatchObject({ status: 'sending', failed: 0 });
    expect(half.rows.every((r) => r.status !== 'pending' || r.claimed_at === null)).toBe(true);

    answer = ok;
    expect(await deliverBroadcast(admin, id)).toMatchObject({ status: 'finished' });
    expect(sentTo).toHaveLength(25);
    expect(new Set(sentTo).size).toBe(25);
  });

  it('stops without losing anyone when the connection is refused', async () => {
    const id = await makeBroadcast(15);
    answer = () => metaError(190, 401);
    await deliverBroadcast(admin, id);
    expect(await state(id)).toMatchObject({
      status: 'paused',
      pause_reason: 'connection',
      pending: 15,
      failed: 0,
    });
  });

  it.each([
    ['Marketing', 2],
    ['Utility', 3],
  ])('%s: who asked to stop while it was running', async (category, reached) => {
    await admin.from('message_templates').delete().eq('account_id', b.accountId).eq('name', 'hello');
    const template = await admin.from('message_templates').insert({
      account_id: b.accountId, user_id: b.userId, name: 'hello', language: 'en_US', category, body_text: 'x',
    });
    if (template.error) throw template.error;
    const id = await makeBroadcast(3);
    const { data } = await admin.from('broadcast_recipients').select('contact_id').eq('broadcast_id', id).limit(1);
    await admin
      .from('contacts')
      .update({ marketing_stopped_at: new Date().toISOString(), marketing_stopped_by: 'contact' })
      .eq('id', data![0].contact_id);
    await deliverBroadcast(admin, id);
    expect(sentTo).toHaveLength(reached);
    const { rows } = await state(id);
    expect(rows.filter((r) => r.error_message === 'sky:stopped')).toHaveLength(3 - reached);
    await admin.from('message_templates').delete().eq('account_id', b.accountId).eq('name', 'hello');
  });

  it('goes on past a person Meta refuses, and sends to them again on request', async () => {
    const id = await makeBroadcast(5);
    let refused = '';
    answer = (to) => ((refused ||= to) === to ? metaError(131026) : ok());
    await deliverBroadcast(admin, id);
    expect(await state(id)).toMatchObject({ status: 'sent', sent: 4, failed: 1 });

    answer = ok;
    const again = await admin.rpc('start_broadcast', {
      p_broadcast_id: id,
      p_account_id: b.accountId,
      p_retry_failed: true,
    });
    expect(again.data).toBe(1);
    await deliverBroadcast(admin, id);
    expect(await state(id)).toMatchObject({ status: 'sent', sent: 5, failed: 0 });
    expect(new Set(sentTo).size).toBe(5);
  });

  it('never sends by itself to someone a dead worker may have reached', async () => {
    const id = await makeBroadcast(2);
    const { data } = await admin.from('broadcast_recipients').select('id').eq('broadcast_id', id).limit(1);
    await admin
      .from('broadcast_recipients')
      .update({ claimed_at: new Date(Date.now() - 11 * 60_000).toISOString() })
      .eq('id', data![0].id);
    await deliverBroadcast(admin, id);
    expect(sentTo).toHaveLength(1);
    const after = await state(id);
    expect(after).toMatchObject({ sent: 1, failed: 1 });
    expect(after.rows.some((r) => r.error_message === 'sky:interrupted')).toBe(true);
  });

  it('takes nobody once its time is up', async () => {
    const id = await makeBroadcast(3);
    expect(await deliverBroadcast(admin, id, Date.now() - 1)).toMatchObject({ status: 'more', sent: 0 });
    expect(sentTo).toEqual([]);
  });

  it('leaves a draft alone', async () => {
    const id = await makeBroadcast(1, 'draft');
    expect(await deliverBroadcast(admin, id)).toEqual({ status: 'not_running' });
    expect(sentTo).toEqual([]);
  });

  it('cannot be started for another business or by a signed-in user directly', async () => {
    const id = await makeBroadcast(1, 'draft');
    const foreign = await admin.rpc('start_broadcast', {
      p_broadcast_id: id,
      p_account_id: other.accountId,
    });
    expect(foreign.data).toBeNull();
    const direct = await b.client.rpc('start_broadcast', {
      p_broadcast_id: id,
      p_account_id: b.accountId,
    });
    expect(direct.error?.code).toBe('42501');
    expect(await state(id)).toMatchObject({ status: 'draft' });
  });
});

describe('shared rate limits', () => {
  it('counts together and starts over when the window ends', async () => {
    const hit = () => admin.rpc('hit_rate_limit', { p_key: `t:${b.marker}`, p_window_ms: 400 }).single();
    const all = await Promise.all([hit(), hit(), hit()]);
    expect(all.map((r) => (r.data as { hits: number }).hits).sort()).toEqual([1, 2, 3]);
    await new Promise((r) => setTimeout(r, 500));
    expect(((await hit()).data as { hits: number }).hits).toBe(1);
  });
});
