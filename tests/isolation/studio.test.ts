// Credits and pictures against the real database. OpenAI is a stand-in.

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Billing } from '@/lib/billing/plans';
import { CREDIT_PACKS, IMAGE_CREDITS, SOURCE_CREDITS, WELCOME_CREDITS } from '@/lib/studio/prices';
import { deleteImage, readSource, runImage, startImage } from '@/lib/studio/run';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

let business: Business;
let other: Business;
let answer: () => Response;

beforeAll(async () => {
  [business, other] = await Promise.all([createBusiness('studio'), createBusiness('studio2')]);
  const real = fetch;
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).startsWith('https://api.openai.com/') ? answer() : real(input, init),
  );
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await Promise.all([deleteBusiness(business), deleteBusiness(other)]);
});

const made = () =>
  Response.json({
    data: [{ b64_json: Buffer.from('a picture').toString('base64') }],
    usage: { input_tokens: 100, output_tokens: 1_000, input_tokens_details: { image_tokens: 0 } },
  });
const order = (source: Blob | null = null) => ({
  prompt: 'a cup',
  shape: 'square' as const,
  quality: 'standard' as const,
  source,
  userId: business.userId,
});
const setWallet = async (values: Record<string, unknown>) => {
  const { error } = await admin.from('wallets').update(values).eq('account_id', business.accountId);
  if (error) throw error;
};
const wallet = async () =>
  (await admin.from('wallets').select('balance_micros, credits').eq('account_id', business.accountId).single()).data;
const buy = async (credits: number, ref = randomUUID(), accountId = business.accountId) =>
  (await admin.rpc('buy_credits', { p_account_id: accountId, p_credits: credits, p_ref: ref })).data;
const clear = () => admin.from('studio_images').delete().eq('account_id', business.accountId).eq('status', 'working');

beforeEach(async () => {
  answer = made;
  await clear();
  await setWallet({ balance_micros: 10_000_000, held_micros: 0, credits: 10 });
});

it('publishes the prices the database charges', async () => {
  const [packs, prices] = await Promise.all([
    admin.from('credit_packs').select('*').order('credits'),
    admin.from('image_prices').select('*'),
  ]);
  expect(packs.data!.map((p) => ({ credits: p.credits, cents: p.price_cents }))).toEqual(CREDIT_PACKS);
  expect(Object.fromEntries(prices.data!.map((p) => [p.kind, p.credits]))).toEqual({
    ...IMAGE_CREDITS,
    source: SOURCE_CREDITS,
  });
});

it('gives a new business its first credits', async () => {
  const { data } = await admin
    .from('credit_entries')
    .select('amount')
    .eq('account_id', other.accountId)
    .eq('kind', 'welcome');
  expect(data).toEqual([{ amount: WELCOME_CREDITS }]);
  const { data: billing } = await other.client.rpc('my_billing');
  expect((billing as Billing).credits).toBe(WELCOME_CREDITS);
});

describe('buying', () => {
  it('takes the price off the balance once, however often it is sent', async () => {
    const ref = randomUUID();
    expect(await Promise.all([buy(100, ref), buy(100, ref)])).toEqual(['ok', 'ok']);
    expect(await wallet()).toEqual({ balance_micros: 1_000_000, credits: 110 });
  });
  it('is refused when the free part of the balance is too small', async () => {
    await setWallet({ held_micros: 1_000_001 });
    expect(await buy(100)).toBe('balance');
    expect(await buy(7)).toBe('unknown');
    expect(await wallet()).toEqual({ balance_micros: 10_000_000, credits: 10 });
  });
  it('never buys twice at once with money for one', async () => {
    const results = await Promise.all([buy(100), buy(100)]);
    expect(results.sort()).toEqual(['balance', 'ok']);
  });
});

describe('a picture', () => {
  it('takes its credits, is stored for this business only, and goes with its file', async () => {
    const id = randomUUID();
    expect(await startImage(id, business.accountId, order())).toBeNull();
    expect(await startImage(id, business.accountId, order())).toBe('repeated');
    const image = await runImage('key', id, business.accountId, order());
    expect(image).toMatchObject({ status: 'ready', credits: 2 });
    expect(await wallet()).toMatchObject({ credits: 8 });
    const { data: cost } = await admin.from('studio_images').select('cost_micros').eq('id', id).single();
    expect(cost).toEqual({ cost_micros: 30_500 });

    expect(await (await readSource(image.media_url!, business.accountId))!.text()).toBe('a picture');
    expect(await readSource(image.media_url!, other.accountId)).toBeNull();
    expect((await business.client.from('studio_images').select('cost_micros').eq('id', id)).error).not.toBeNull();

    expect(await deleteImage(id, other.accountId, null)).toBe(false);
    expect(await deleteImage(id, business.accountId, other.userId)).toBe(false);
    expect(await deleteImage(id, business.accountId, business.userId)).toBe(true);
    expect(await readSource(image.media_url!, business.accountId)).toBeNull();
  });

  it.each([
    [400, 'moderation_blocked', 'refused'],
    [429, 'insufficient_quota', 'setup'],
    [429, 'rate_limit_exceeded', 'busy'],
    [500, 'server_error', 'failed'],
  ])('gives the credits back once after %i %s', async (status, code, problem) => {
    const id = randomUUID();
    await startImage(id, business.accountId, order());
    answer = () => Response.json({ error: { code, message: 'no' } }, { status });
    expect(await runImage('key', id, business.accountId, order())).toMatchObject({ status: 'failed', problem });
    await admin.rpc('fail_image', { p_id: id, p_problem: 'slow' });
    expect(await wallet()).toMatchObject({ credits: 10 });
  });

  it('costs one more when it starts from another, and is refused without enough credits', async () => {
    await setWallet({ credits: 5 });
    const source = new Blob(['x'], { type: 'image/png' });
    expect(await startImage(randomUUID(), business.accountId, order(source))).toBeNull();
    expect(await wallet()).toMatchObject({ credits: 2 });
    expect(await startImage(randomUUID(), business.accountId, order(source))).toBe('credits');
    const both = await Promise.all(
      [1, 2].map(() => startImage(randomUUID(), business.accountId, order())),
    );
    expect(both.filter((refusal) => refusal === null)).toHaveLength(1);
    expect(await wallet()).toMatchObject({ credits: 0 });
  });

  it('waits when three are being made, and for an active plan', async () => {
    for (let i = 0; i < 3; i++) expect(await startImage(randomUUID(), business.accountId, order())).toBeNull();
    expect(await startImage(randomUUID(), business.accountId, order())).toBe('busy');
    await clear();
    const plan = (values: object) =>
      admin.from('subscriptions').update(values).eq('account_id', business.accountId);
    await plan({ status: 'canceled' });
    expect(await startImage(randomUUID(), business.accountId, order())).toBe('plan');
    expect(await buy(100)).toBe('plan');
    await plan({ status: 'active' });
  });
});

it('lets nobody change credits or pictures from outside', async () => {
  const { client, accountId } = business;
  const calls = await Promise.all([
    client.rpc('change_credits', { p_account_id: accountId, p_kind: 'adjustment', p_amount: 99, p_ref: 'x' }),
    client.rpc('buy_credits', { p_account_id: accountId, p_credits: 100, p_ref: randomUUID() }),
    client.rpc('fail_image', { p_id: randomUUID(), p_problem: 'x' }),
    client.from('wallets').update({ credits: 99 }).eq('account_id', accountId),
    client.from('studio_images').update({ credits: 0 }).eq('account_id', accountId),
    client.from('credit_entries').insert({ account_id: accountId, kind: 'adjustment', amount: 9, ref: 'y' }),
  ]);
  for (const { error } of calls) expect(error).not.toBeNull();
  expect(await wallet()).toMatchObject({ credits: 10 });
});
