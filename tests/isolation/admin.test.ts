// The numbers of the admin area, and who may ask for them.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AccountRow, Overview } from '@/lib/admin/data';
import { admin, createBusiness, deleteBusiness, type Business } from './business';

let a: Business;

beforeAll(async () => {
  a = await createBusiness('admin');
});
afterAll(() => deleteBusiness(a));

describe('admin area', () => {
  it.each(['admin_overview', 'admin_accounts'])('%s is closed to a business', async (name) => {
    const { data, error } = await a.client.rpc(name);
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it('counts businesses, and not the income of test payments', async () => {
    const { data, error } = await admin.rpc('admin_overview');
    expect(error).toBeNull();
    const overview = data as Overview;
    expect(overview.accounts).toBeGreaterThan(0);
    expect(overview.days).toHaveLength(30);
    expect(overview.health.openTickets).toBeGreaterThan(0);
    const live = await admin.from('payments').select('id').eq('live', true).limit(1);
    if (live.data?.length === 0) expect(overview.income).toEqual({});
  });

  it('finds one business by name, and by its id', async () => {
    const byName = await admin.rpc('admin_accounts', { p_search: a.marker.toUpperCase() });
    expect(byName.error).toBeNull();
    const [row, ...others] = byName.data as AccountRow[];
    expect(others).toEqual([]);
    expect(row).toMatchObject({ id: a.accountId, plan: 'business', state: 'active', total: 1, members: 1 });
    const byId = await admin.rpc('admin_accounts', { p_id: a.accountId });
    expect((byId.data as AccountRow[]).map((r) => r.id)).toEqual([a.accountId]);
    const other = await admin.rpc('admin_accounts', { p_id: a.accountId, p_state: 'locked' });
    expect(other.data).toEqual([]);
  });

  it('lets a business read its questions but not write them past the server', async () => {
    const ticket = await a.client.from('support_tickets').select('id').single();
    expect(ticket.error).toBeNull();
    const write = await a.client
      .from('support_messages')
      .insert({ ticket_id: ticket.data!.id, from_us: true, body: 'x' });
    expect(write.error).not.toBeNull();
  });
});
