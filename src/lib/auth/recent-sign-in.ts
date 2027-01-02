import type { SupabaseClient } from '@supabase/supabase-js';

const RECENT_MS = 10 * 60_000;

/**
 * Whether the person proved who they are in the last ten minutes, in this
 * login. Supabase signs the time of each proof into the session (`amr`), and
 * a refresh does not renew it.
 */
export async function signedInRecently(
  supabase: Pick<SupabaseClient, 'auth'>,
  now = Date.now(),
): Promise<boolean> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return false;
  const proofs: unknown = data.claims.amr;
  if (!Array.isArray(proofs)) return false;
  return proofs.some(
    (proof) => typeof proof?.timestamp === 'number' && now - proof.timestamp * 1000 < RECENT_MS,
  );
}
