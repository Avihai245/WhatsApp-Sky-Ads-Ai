// Two businesses on one database: business A, signed in normally, tries
// to read, change, delete and plant rows in business B's data, table by
// table. A new table fails the first test until it is seeded here, so
// nothing can ship without being covered.

import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  admin,
  ANON_KEY,
  createBusiness,
  deleteBusiness,
  exposedTables,
  snapshot,
  SUPABASE_URL,
  type Business,
} from './business';
import { NOT_CUSTOMER_DATA, SERVER_ONLY } from './tables';

let a: Business;
let b: Business;
let before: Record<string, unknown>;
const tables = await exposedTables();
const tenantTables = tables.filter((t) => !NOT_CUSTOMER_DATA.includes(t));

beforeAll(async () => {
  [a, b] = await Promise.all([createBusiness('a'), createBusiness('b')]);
  before = await snapshot(b);
});

afterAll(async () => {
  await Promise.all([a, b].filter(Boolean).map(deleteBusiness));
});

async function expectBUntouched() {
  expect(await snapshot(b)).toEqual(before);
}

describe('coverage', () => {
  it('has a row of business B in every table', () => {
    expect(Object.keys(b.rows).sort()).toEqual(tenantTables);
  });
});

describe('functions', () => {
  it('a visitor may call only the two meant for visitors', async () => {
    const api = (await fetch(`${SUPABASE_URL}/rest/v1/`, { headers: { apikey: ANON_KEY } }).then((r) =>
      r.json(),
    )) as { paths: Record<string, unknown> };
    expect(Object.keys(api.paths).filter((path) => path.startsWith('/rpc/')).sort()).toEqual([
      '/rpc/is_account_member',
      '/rpc/peek_invitation',
    ]);
  });
});

describe.each(tenantTables)('%s', (table) => {
  it('shows a business its own row and nobody else’s', async () => {
    const own = a.rows[table];
    const other = b.rows[table];
    const mine = await a.client.from(table).select(own.column).eq(own.column, own.value);
    if (SERVER_ONLY.includes(table)) {
      expect(mine.data ?? []).toEqual([]);
    } else {
      expect(mine.error).toBeNull();
      expect(mine.data).toHaveLength(1);
    }

    const theirs = await a.client
      .from(table)
      .select(other.column)
      .eq(other.column, other.value);
    expect(theirs.data ?? []).toEqual([]);
  });

  it('hides everything from a visitor who is not signed in', async () => {
    const visitor = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    });
    const res = await visitor.from(table).select(b.rows[table].column).limit(5);
    expect(res.data ?? []).toEqual([]);
  });

  it('does not let another business change, delete or move a row', async () => {
    const { column, value } = b.rows[table];
    const row = before[table] as Record<string, unknown>;
    // Writing back a value the row already has isolates the access rule
    // from any check constraint; the delete below proves the rest.
    const writable = Object.keys(row).find((c) => c !== column && row[c] !== null)!;
    const updated = await a.client
      .from(table)
      .update({ [writable]: row[writable] })
      .eq(column, value)
      .select(column);
    expect(updated.data ?? []).toEqual([]);

    if ('account_id' in row) {
      const own = a.rows[table];
      await a.client
        .from(table)
        .update({ account_id: b.accountId })
        .eq(own.column, own.value);
      const mine = await admin
        .from(table)
        .select('account_id')
        .eq(own.column, own.value)
        .single();
      expect(mine.data?.account_id).toBe(a.accountId);
    }

    const deleted = await a.client.from(table).delete().eq(column, value).select(column);
    expect(deleted.data ?? []).toEqual([]);
    await expectBUntouched();
  });

  it('does not let another business plant a row', async () => {
    const row = { ...(before[table] as Record<string, unknown>) };
    if ('id' in row) row.id = randomUUID();
    // Claim to be the signed-in user, otherwise a rule about authorship
    // could be what refuses the row.
    for (const c of ['user_id', 'created_by', 'created_by_user_id']) {
      if (c in row && table !== 'profiles') row[c] = a.userId;
    }
    const generated = ['fts', 'phone_normalized'];
    for (const c of generated) delete row[c];

    const planted = await a.client.from(table).insert(row);
    expect(planted.error, `${table} accepted a row for another business`).not.toBeNull();
    // 42501 is "refused by permission or access rule". Anything else would
    // mean the row was stopped by luck (a duplicate key, a bad value).
    expect(`${table}: ${planted.error?.code}`).toBe(`${table}: 42501`);
  });
});

describe('functions', () => {
  const calls: Array<[string, () => Record<string, unknown>]> = [
    ['remove_account_member', () => ({ p_user_id: b.userId })],
    ['set_member_role', () => ({ p_user_id: b.userId, p_new_role: 'viewer' })],
    ['transfer_account_ownership', () => ({ p_new_owner_user_id: b.userId })],
    [
      'replace_flow_graph',
      () => ({ p_flow_id: b.rows.flows.value, p_nodes: [], p_flow: { name: 'taken' } }),
    ],
    ['replace_flow_nodes', () => ({ p_flow_id: b.rows.flows.value, p_nodes: [] })],
    ['recompute_broadcast_counts', () => ({ bid: b.rows.broadcasts.value })],
    [
      'claim_ai_reply_slot',
      () => ({ conversation_id: b.rows.conversations.value, max_replies: 5 }),
    ],
  ];

  it.each(calls)('%s cannot reach another business', async (name, args) => {
    const res = await a.client.rpc(name, args());
    expect(res.error ?? (res.data ? 'succeeded' : null)).not.toBe('succeeded');
    await expectBUntouched();
  });

  it('dashboard_overview counts only the caller’s data', async () => {
    const res = await a.client.rpc('dashboard_overview', { p_days: 30, p_tz: 'UTC' });
    expect(res.error).toBeNull();
    expect(JSON.stringify(res.data)).not.toContain(b.marker);
  });
});

describe('roles', () => {
  it.each([{ role: 'admin' }, { account_role: 'owner' }])(
    'nobody changes their own role directly: %o',
    async (change) => {
      const { error } = await a.client.from('profiles').update(change).eq('user_id', a.userId);
      if ('role' in change) expect(error?.code).toBe('42501');
      const { data } = await admin.from('profiles').select('role, account_role').eq('user_id', a.userId).single();
      expect(data).toEqual({ role: 'user', account_role: 'owner' });
    },
  );
});

describe('files', () => {
  it('opens its own file but not another business’s', async () => {
    const own = await a.client.storage.from('chat-media').download(a.mediaPath);
    expect(own.error).toBeNull();
    const theirs = await a.client.storage.from('chat-media').download(b.mediaPath);
    expect(theirs.data).toBeNull();
    const listed = await a.client.storage.from('chat-media').list(`account-${b.accountId}`);
    expect(listed.data ?? []).toEqual([]);
  });

  it('cannot write into or delete from another business’s folder', async () => {
    const bucket = a.client.storage.from('chat-media');
    const planted = await bucket.upload(
      `account-${b.accountId}/${randomUUID()}.png`,
      Buffer.from('x'),
      { contentType: 'image/png' },
    );
    expect(planted.error).not.toBeNull();
    await bucket.remove([b.mediaPath]);
    const still = await admin.storage.from('chat-media').download(b.mediaPath);
    expect(still.error).toBeNull();
  });
});
