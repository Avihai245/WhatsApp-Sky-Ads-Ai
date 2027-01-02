import { supabaseAdmin } from '@/lib/flows/admin-client';

/** Writes down what was done in the admin area, and by whom. */
export async function logAdmin(
  actor: string,
  action: string,
  accountId: string | null = null,
  details: Record<string, unknown> = {},
): Promise<void> {
  const { error } = await supabaseAdmin()
    .from('admin_log')
    .insert({ actor, action, account_id: accountId, details });
  if (error) throw error;
}
