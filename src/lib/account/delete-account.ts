import { endCustomer } from '@/lib/billing/end-customer';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { disconnectNumber } from '@/lib/whatsapp/connect-number';

const PAGE = 100;

/** Empties a folder. False when the time ran out before it was empty. */
async function emptyFolder(bucket: string, folder: string, until: number): Promise<boolean> {
  const files = supabaseAdmin().storage.from(bucket);
  for (;;) {
    const { data, error } = await files.list(folder, { limit: PAGE });
    if (error) throw error;
    if (data.length === 0) return true;
    // A folder has no id of its own.
    for (const inner of data.filter((entry) => entry.id === null)) {
      if (!(await emptyFolder(bucket, `${folder}/${inner.name}`, until))) return false;
    }
    const paths = data.filter((entry) => entry.id !== null).map((entry) => `${folder}/${entry.name}`);
    if (paths.length > 0) {
      const removed = await files.remove(paths);
      if (removed.error) throw removed.error;
      if (removed.data.length === 0) throw new Error(`files in ${bucket} could not be deleted`);
    }
    if (Date.now() > until) return false;
  }
}

/**
 * Deletes a business for good: the payments, the number, the files and then
 * the data with the logins of its team. Every step can run again, so after
 * an error, or when there were too many files for one request (false), the
 * same call goes on from there.
 */
export async function deleteAccount(
  accountId: string,
  ownerId: string,
  filesMs = 25_000,
): Promise<boolean> {
  const db = supabaseAdmin();
  const until = Date.now() + filesMs;
  const { data: people, error } = await db.from('profiles').select('user_id').eq('account_id', accountId);
  if (error) throw error;

  await endCustomer(accountId);
  await disconnectNumber(db, accountId);
  for (const [bucket, folder] of [
    ['chat-media', `account-${accountId}`],
    ['flow-media', `account-${accountId}`],
    ...people.map(({ user_id }) => ['avatars', user_id as string]),
  ]) {
    if (!(await emptyFolder(bucket, folder, until))) return false;
  }

  const { error: deleteError } = await db.rpc('delete_account', {
    p_account_id: accountId,
    p_owner: ownerId,
  });
  if (deleteError) throw deleteError;
  return true;
}
