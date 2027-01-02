import { getT } from '@/lib/i18n/translate';

const t = getT('AuthErrors');

// Supabase's own texts are English only. Its codes:
// https://supabase.com/docs/guides/auth/debugging/error-codes
const KEYS: Record<string, string> = {
  invalid_credentials: 'credentials',
  email_not_confirmed: 'unconfirmed',
  user_already_exists: 'exists',
  email_exists: 'exists',
  weak_password: 'weakPassword',
  same_password: 'samePassword',
  email_address_invalid: 'email',
  over_request_rate_limit: 'tooMany',
  over_email_send_rate_limit: 'tooMany',
  signup_disabled: 'closed',
  email_provider_disabled: 'closed',
};

/** What to tell a person whose sign-in, sign-up or reset was refused. */
export function authErrorText(error: { code?: string; name?: string; status?: number }): string {
  const key = error.code && KEYS[error.code];
  if (key) return t(key);
  if (error.status === 429) return t('tooMany');
  // No answer came at all.
  if (error.name === 'AuthRetryableFetchError' && !error.status) return t('offline');
  return t('other');
}
