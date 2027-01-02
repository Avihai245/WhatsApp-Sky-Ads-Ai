/**
 * The people who run Sky CRM itself, by email: ADMIN_EMAILS, separated by
 * commas. The address must be confirmed, or anybody could sign up with it.
 */
export function isPlatformAdmin(
  user: { email?: string | null; email_confirmed_at?: string | null } | null | undefined,
): boolean {
  const email = user?.email?.toLowerCase();
  if (!email || !user?.email_confirmed_at) return false;
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .includes(email);
}
