// From a click on an ad to a report at Meta, with Meta itself played by a
// stand-in. The deal is changed by a signed-in person, as in the app.

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { captureAdClick } from '@/lib/contacts/referral-source';
import { runConversions } from '@/lib/conversions/run';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

const CLID = 'ARAkLkA8rmlFeiCktEJQ-QTwRiyYHAFDLMNDBH0CD3qpjd0HR4irJ6LEkR7JwFF4XvnO2E4Nx0';
const seconds = (daysAgo = 0) => String(Math.floor(Date.now() / 1000 - daysAgo * 86_400));
const realFetch = globalThis.fetch;

let business: Business;
let contactId: string;
let stages: string[];
let sent: { path: string; event: Record<string, unknown> }[];
let meta: () => Response | Promise<Response>;

const click = (clid = CLID, daysAgo = 0, wabaId = business.marker) =>
  captureAdClick(
    admin,
    { accountId: business.accountId, contactId, wabaId },
    { ctwa_clid: clid },
    seconds(daysAgo),
  );
const settings = (row: Record<string, unknown>) =>
  admin.from('conversion_settings').update(row).eq('account_id', business.accountId);
const events = async () =>
  (
    await admin
      .from('conversion_events')
      .select('event, status, value, currency, error, attempts')
      .eq('account_id', business.accountId)
      .order('event')
  ).data!;
const due = () =>
  admin
    .from('conversion_events')
    .update({ due_at: new Date(Date.now() - 1000).toISOString() })
    .eq('account_id', business.accountId)
    .eq('status', 'waiting');
const openDeal = async (row: Record<string, unknown> = {}) => {
  const { data, error } = await business.client
    .from('deals')
    .insert({
      account_id: business.accountId,
      user_id: business.userId,
      pipeline_id: business.rows.pipelines.value,
      stage_id: stages[0],
      contact_id: contactId,
      title: 'x',
      currency: 'ILS',
      ...row,
    })
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
};
const change = async (id: string, row: Record<string, unknown>) => {
  const { error } = await business.client.from('deals').update(row).eq('id', id);
  if (error) throw error;
};

beforeAll(async () => {
  business = await createBusiness('ads');
  contactId = business.rows.contacts.value;
  const { data } = await admin
    .from('pipeline_stages')
    .insert({ pipeline_id: business.rows.pipelines.value, name: 'next', position: 1 })
    .select('id')
    .single();
  stages = [business.rows.pipeline_stages.value, data!.id];
});
afterAll(() => deleteBusiness(business));

beforeEach(async () => {
  await admin.from('deals').delete().eq('account_id', business.accountId);
  await admin.from('ad_clicks').delete().eq('account_id', business.accountId);
  await settings({ enabled: true, waba_id: business.marker, dataset_id: '123' });
  sent = [];
  meta = () => Response.json({ events_received: 1 });
  vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
    if (!String(url).startsWith('https://graph.facebook.com/')) return realFetch(url, init);
    sent.push({
      path: new URL(String(url)).pathname.replace(/^\/v[\d.]+/, ''),
      event: JSON.parse(String(init!.body)).data[0],
    });
    return meta();
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('results of ads', () => {
  it('go to Meta as the deal moves on, each of them once', async () => {
    await click();
    const id = await openDeal();
    expect(await events()).toMatchObject([{ event: 'lead', status: 'waiting' }]);
    await runConversions();
    expect(sent).toEqual([]); // half an hour to undo

    await change(id, { stage_id: stages[1] });
    await change(id, { status: 'won' });
    expect((await events()).map((e) => e.event)).toEqual(['lead', 'qualified']);
    await change(id, { value: 250 });
    await due();
    await runConversions();
    await runConversions();

    expect(sent).toHaveLength(3);
    expect(new Set(sent.map((s) => s.path))).toEqual(new Set(['/123/events']));
    const purchase = sent.find((s) => s.event.event_name === 'Purchase')!.event;
    expect(purchase).toEqual({
      event_name: 'Purchase',
      event_time: expect.any(Number),
      event_id: expect.any(String),
      action_source: 'business_messaging',
      messaging_channel: 'whatsapp',
      user_data: { whatsapp_business_account_id: business.marker, ctwa_clid: CLID },
      custom_data: { value: 250, currency: 'ILS' },
    });
    expect((await events()).every((e) => e.status === 'sent')).toBe(true);
  });

  it('say nothing of a deal that was taken back in time', async () => {
    await click();
    const id = await openDeal({ value: 90 });
    await change(id, { status: 'won' });
    await change(id, { status: 'open' });
    await due();
    await runConversions();
    expect(sent.map((s) => s.event.event_name)).toEqual(['LeadSubmitted']);
  });

  it('count one click as one lead', async () => {
    await click();
    await openDeal();
    await openDeal();
    expect(await events()).toHaveLength(1);
  });

  it('are kept only for an ad of the last 90 days, when it is turned on, and for the connected account', async () => {
    await openDeal(); // came without an ad
    await click(CLID, 91);
    await openDeal();
    await click('not an id!');
    await click(CLID, 1, 'another-waba');
    await openDeal();
    await click();
    await settings({ enabled: false });
    await openDeal();
    expect(await events()).toEqual([]);
  });

  it('use the newest click, in whatever order the messages came', async () => {
    await click(`${CLID}new`, 1);
    await click(`${CLID}old`, 5);
    const { data } = await admin.from('ad_clicks').select('clid').eq('contact_id', contactId).single();
    expect(data!.clid).toBe(`${CLID}new`);
  });

  it('wait when the connection was refused, and stop when Meta refuses the report', async () => {
    await click();
    await openDeal();
    await due();
    meta = () => Response.json({ error: { code: 190, message: 'x' } }, { status: 401 });
    await runConversions();
    expect(await events()).toMatchObject([{ status: 'waiting', error: 'expired', attempts: 1 }]);
    await due();
    meta = () => Response.json({ error: { code: 100, message: 'x' } }, { status: 400 });
    await runConversions();
    expect(await events()).toMatchObject([{ status: 'failed', error: 'other', attempts: 2 }]);
  });

  it('are not sent again when no answer came', async () => {
    await click();
    await openDeal();
    await due();
    meta = () => Promise.reject(new TypeError('fetch failed'));
    await runConversions();
    await due();
    await runConversions();
    expect(sent).toHaveLength(1);
    expect(await events()).toMatchObject([{ status: 'unknown' }]);
  });

  it('cannot be written or claimed by a signed-in person', async () => {
    const { client, accountId } = business;
    expect((await client.rpc('claim_conversions', { p_limit: 1 })).error).not.toBeNull();
    expect(
      (await client.from('conversion_settings').update({ dataset_id: '9' }).eq('account_id', accountId)).error,
    ).not.toBeNull();
  });
});
