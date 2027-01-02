import { getT } from '@/lib/i18n/translate';

const t = getT('Billing.limits');
const LIMITS = ['members', 'contacts', 'automations', 'flows', 'api'];

/**
 * The database refuses a write over the plan's limit with
 * `plan_limit:<what>`. Returns the sentence for a person, or null when the
 * error is about something else.
 */
export function planLimitText(error: unknown): string | null {
  const message =
    typeof error === 'string' ? error : (error as { message?: unknown } | null)?.message;
  const what = typeof message === 'string' ? /plan_limit:(\w+)/.exec(message)?.[1] : undefined;
  return what && LIMITS.includes(what) ? t(what) : null;
}
