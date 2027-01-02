// Deleting a business: nothing of it stays, and nothing of anybody else goes.

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { deleteAccount } from '@/lib/account/delete-account';
import { contactsCsv } from '@/lib/contacts/export-contacts';
import { admin, createBusiness, deleteBusiness, snapshot, type Business } from './business';

const del = vi.hoisted(() => vi.fn(async () => ({ deleted: true })));
vi.mock('@/lib/billing/stripe', async (original) => ({
  ...(await original<typeof import('@/lib/billing/stripe')>()),
  connectedStripe: async () => ({ stripe: { customers: { del } } }),
}));

let leaving: Business;
let staying: Business;

beforeAll(async () => {
  [leaving, staying] = await Promise.all([createBusiness('leaving'), createBusiness('staying')]);
});
afterAll(() => Promise.all([leaving, staying].map(deleteBusiness)));

describe('contacts export', () => {
  it('holds the contacts of the business, and no one else’s', async () => {
    const csv = await contactsCsv(leaving.client, leaving.accountId);
    expect(csv).toContain(`"${leaving.marker}"`);
    expect(csv).not.toContain(staying.marker);
    expect(await contactsCsv(leaving.client, staying.accountId)).not.toContain(staying.marker);
  });
});

describe('deleting a business', () => {
  it('is closed to everybody but the server, and only for its owner', async () => {
    const args = { p_account_id: leaving.accountId, p_owner: leaving.userId };
    expect((await leaving.client.rpc('delete_account', args)).error).not.toBeNull();
    const wrong = await admin.rpc('delete_account', { ...args, p_owner: staying.userId });
    expect(wrong.error?.code).toBe('42501');
  });

  it('removes its data, files and logins, and keeps what its people made elsewhere', async () => {
    // Made by this owner when they still worked for the other business.
    const elsewhere = await admin
      .from('quick_replies')
      .update({ user_id: leaving.userId })
      .eq('account_id', staying.accountId)
      .select('id');
    expect(elsewhere.error).toBeNull();
    expect(elsewhere.data!.length).toBeGreaterThan(0);
    await admin.storage
      .from('avatars')
      .upload(`${leaving.userId}/a.png`, new Blob(['x'], { type: 'image/png' }));
    const before = await snapshot(staying);

    expect(await deleteAccount(leaving.accountId, leaving.userId)).toBe(true);

    expect(del).toHaveBeenCalledWith(`cus_${leaving.marker}`);
    const left = await snapshot(leaving);
    const kept = Object.entries(left).filter(([, row]) => (Array.isArray(row) ? row.length : row));
    // The books and our own log, without the business; the rest are not tied
    // to a business and the fixture clears them itself.
    expect(kept.map(([table]) => table).sort()).toEqual([
      'admin_log',
      'payments',
      'platform_settings',
      'rate_limits',
      'webhook_events',
    ]);
    const payment = await admin.from('payments').select('account_id').eq('id', `pi_${leaving.marker}`).single();
    expect(payment.data).toEqual({ account_id: null });
    expect((await admin.auth.admin.getUserById(leaving.userId)).data.user).toBeNull();
    for (const [bucket, folder] of [
      ['chat-media', `account-${leaving.accountId}`],
      ['avatars', leaving.userId],
    ]) {
      expect((await admin.storage.from(bucket).list(folder)).data).toEqual([]);
    }

    const reply = await admin.from('quick_replies').select('user_id').eq('id', elsewhere.data![0].id).single();
    expect(reply.data).toEqual({ user_id: staying.userId });
    const after = await snapshot(staying);
    delete (before as Record<string, unknown>).quick_replies;
    delete (after as Record<string, unknown>).quick_replies;
    expect(after).toEqual(before);
  });
});
