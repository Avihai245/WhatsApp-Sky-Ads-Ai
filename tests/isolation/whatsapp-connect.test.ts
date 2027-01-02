// Connecting a number and the events that follow, against the real database
// with Meta replaced.

import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectNumber, disconnectNumber, registerWithPin } from '@/lib/whatsapp/connect-number';
import { decrypt } from '@/lib/whatsapp/encryption';
import { processWebhookEvent } from '@/lib/whatsapp/webhook-processor';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

const SECRET = 'isolation-test';
const digits = () => String(Math.floor(1e14 + Math.random() * 8e14));

let a: Business;
let b: Business;
let calls: { method: string; path: string; body: unknown }[];
let refuse: Record<string, [code: number, message: string]>;
const realFetch = globalThis.fetch;
const phone = digits();
const waba = digits();

beforeAll(async () => {
  vi.stubEnv('META_APP_ID', '999');
  vi.stubEnv('META_APP_SECRET', SECRET);
  [a, b] = await Promise.all([createBusiness('conn-a'), createBusiness('conn-b')]);
  await admin.from('whatsapp_config').delete().in('account_id', [a.accountId, b.accountId]);
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.hostname !== 'graph.facebook.com') return realFetch(input, init);
    const method = init?.method ?? 'GET';
    const path = url.pathname.split('/').slice(2).join('/');
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
    const no = refuse[`${method} ${path}`];
    if (no) return Response.json({ error: { code: no[0], message: no[1] } }, { status: 400 });
    if (path === 'oauth/access_token') {
      return Response.json({ access_token: `token-of-${url.searchParams.get('code')}` });
    }
    if (path === `${waba}/phone_numbers`) return Response.json({ data: [{ id: phone }] });
    if (path.endsWith('/phone_numbers')) return Response.json({ data: [] });
    if (path === phone) {
      return Response.json({ id: phone, display_phone_number: '+972 50-000-0000', verified_name: 'Studio' });
    }
    return Response.json({ success: true });
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await Promise.all([deleteBusiness(a), deleteBusiness(b)]);
});

beforeEach(async () => {
  calls = [];
  refuse = {};
  await admin.from('whatsapp_config').delete().eq('phone_number_id', phone);
});

const connect = (who: Business, extra: Partial<Parameters<typeof connectNumber>[1]> = {}) =>
  connectNumber(admin, {
    accountId: who.accountId,
    userId: who.userId,
    code: 'abc',
    phoneNumberId: phone,
    wabaIds: [digits(), waba],
    onPhoneApp: false,
    ...extra,
  });
const stored = async (who: Business) =>
  (await admin.from('whatsapp_config').select('*').eq('account_id', who.accountId).maybeSingle()).data;
const did = (call: string) => calls.some((c) => `${c.method} ${c.path}` === call);

function deliver(field: string, value: unknown, entryId = waba) {
  const body = JSON.stringify({ entry: [{ id: entryId, changes: [{ field, value }] }] });
  return processWebhookEvent(
    body,
    `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`,
  );
}

describe('connecting a number', () => {
  it('stores the token encrypted, subscribes and registers', async () => {
    expect(await connect(a)).toEqual({ ok: true, phone: '+972 50-000-0000', name: 'Studio' });
    const row = await stored(a);
    expect(row).toMatchObject({ waba_id: waba, status: 'connected', on_phone_app: false });
    expect(row.access_token).not.toContain('token-of-abc');
    expect(decrypt(row.access_token)).toBe('token-of-abc');
    expect(did(`POST ${waba}/subscribed_apps`)).toBe(true);
    const registered = calls.find((c) => c.path === `${phone}/register`)!.body as { pin: string };
    expect(registered.pin).toMatch(/^\d{6}$/);
    expect(decrypt(row.two_step_pin)).toBe(registered.pin);

    // Connecting again must use the same PIN, or Meta refuses it.
    calls = [];
    await connect(a);
    expect(calls.find((c) => c.path === `${phone}/register`)!.body).toMatchObject(registered);
  });

  it('does not register a number that stays in the app on the phone', async () => {
    expect(await connect(a, { onPhoneApp: true })).toMatchObject({ ok: true });
    expect(did(`POST ${phone}/register`)).toBe(false);
    expect(await stored(a)).toMatchObject({ status: 'connected', on_phone_app: true });
  });

  it('refuses a number that is not in the approved account', async () => {
    expect(await connect(a, { wabaIds: [digits()] })).toEqual({ ok: false, error: 'mismatch' });
    expect(await stored(a)).toBeNull();
  });

  it('never moves a number away from another business', async () => {
    await connect(a);
    expect(await connect(b, { code: 'other' })).toEqual({ ok: false, error: 'taken' });
    expect(await stored(b)).toBeNull();
    expect(decrypt((await stored(a)).access_token)).toBe('token-of-abc');
  });

  it('asks for the PIN when the number already had one, and finishes with it', async () => {
    refuse[`POST ${phone}/register`] = [133005, 'Two step verification PIN mismatch'];
    expect(await connect(a)).toMatchObject({ ok: false, error: 'pin', saved: true });
    expect(await stored(a)).toMatchObject({ status: 'disconnected', last_registration_error: 'pin' });
    expect(await registerWithPin(admin, a.accountId, '111111')).toMatchObject({ error: 'pin' });

    refuse = {};
    expect(await registerWithPin(admin, a.accountId, '123456')).toMatchObject({ ok: true });
    const row = await stored(a);
    expect(row).toMatchObject({ status: 'connected', last_registration_error: null });
    expect(decrypt(row.two_step_pin)).toBe('123456');
  });

  it('saves nothing when Meta refuses the code', async () => {
    refuse['GET oauth/access_token'] = [190, 'Code expired'];
    expect(await connect(a)).toMatchObject({ ok: false, error: 'expired' });
    expect(await stored(a)).toBeNull();
  });

  it('disconnects even when Meta no longer answers', async () => {
    await connect(a);
    refuse[`DELETE ${waba}/subscribed_apps`] = [190, 'gone'];
    await disconnectNumber(admin, a.accountId);
    expect(await stored(a)).toBeNull();
  });
});

describe('events after connecting', () => {
  it('marks the connection when the business removes it inside Meta', async () => {
    await connect(a);
    await deliver('account_update', { event: 'PARTNER_REMOVED' }, digits());
    expect(await stored(a)).toMatchObject({ status: 'connected' });
    await deliver('account_update', { event: 'PARTNER_REMOVED' });
    expect(await stored(a)).toMatchObject({
      status: 'disconnected',
      last_registration_error: 'removed',
    });
  });

  it('shows what the owner wrote on the phone, once', async () => {
    await connect(a, { onPhoneApp: true });
    const event = {
      metadata: { phone_number_id: phone },
      message_echoes: [
        {
          from: '972500000000',
          to: '972521112233',
          id: `wamid.${a.marker}.echo`,
          timestamp: String(Math.floor(Date.now() / 1000)),
          type: 'text',
          text: { body: 'נדבר מחר' },
        },
      ],
    };
    await deliver('smb_message_echoes', event);
    await deliver('smb_message_echoes', event);
    const { data } = await admin
      .from('messages')
      .select('sender_type, content_text, conversations!inner(account_id, unread_count, last_message_text, contacts(phone))')
      .eq('message_id', `wamid.${a.marker}.echo`);
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({
      sender_type: 'agent',
      content_text: 'נדבר מחר',
      conversations: {
        account_id: a.accountId,
        unread_count: 0,
        last_message_text: 'נדבר מחר',
        contacts: { phone: '972521112233' },
      },
    });
  });
});

describe('no more marketing', () => {
  const person = '972501112233';
  const now = Math.floor(Date.now() / 1000);
  const metadata = { phone_number_id: phone };
  const write = (body: string, at = now) =>
    deliver('messages', {
      metadata,
      contacts: [{ profile: { name: 'Dana' }, wa_id: person }],
      messages: [{ id: `wamid.${digits()}`, from: person, timestamp: String(at), type: 'text', text: { body } }],
    });
  const prefer = (value: string, at: number) =>
    deliver('user_preferences', {
      metadata,
      user_preferences: [{ wa_id: person, category: 'marketing_messages', value, timestamp: at }],
    });
  const marked = async () =>
    (
      await admin
        .from('contacts')
        .select('marketing_stopped_by')
        .eq('account_id', a.accountId)
        .eq('phone', person)
        .single()
    ).data!.marketing_stopped_by;

  it('is marked by a stop word, by WhatsApp itself, and by a refused message', async () => {
    await connect(a);
    await write('שלום, כמה עולה?');
    expect(await marked()).toBeNull();
    await write('הסר');
    expect(await marked()).toBe('contact');

    await prefer('resume', now - 60); // late, from before the stop
    expect(await marked()).toBe('contact');
    await prefer('resume', now + 60);
    expect(await marked()).toBeNull();
    await prefer('stop', now + 120);
    expect(await marked()).toBe('whatsapp');

    await prefer('resume', now + 180);
    await deliver('messages', {
      metadata,
      statuses: [
        {
          id: `wamid.${digits()}`,
          status: 'failed',
          timestamp: String(now + 240),
          recipient_id: person,
          errors: [{ code: 131050, title: 'stopped' }],
        },
      ],
    });
    expect(await marked()).toBe('whatsapp');
  });
});
