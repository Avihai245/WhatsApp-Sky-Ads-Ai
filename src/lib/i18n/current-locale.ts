import { workUnitAsyncStorage } from 'next/dist/server/app-render/work-unit-async-storage.external';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isLocale,
  pickLocale,
  type AppLocale,
} from '@/i18n/locales';

/**
 * The language of whoever is being answered right now, without awaiting.
 *
 * In the browser it is the page's language. On the server it comes from the
 * request being handled. Next only offers `cookies()` as a promise, and the
 * translators this serves are called from plain synchronous code (validators,
 * error classes), so it reads the same per-request store `cookies()` reads.
 * That store is internal to Next: if an upgrade moves it, the import or
 * tests/isolation/locale.test.ts fails rather than everyone silently getting
 * English.
 *
 * Outside a request (a scheduled job, a webhook from Meta) it is the default.
 */
export function currentLocale(): AppLocale {
  if (typeof window !== 'undefined') {
    const lang = document.documentElement.lang;
    return isLocale(lang) ? lang : DEFAULT_LOCALE;
  }
  const store = workUnitAsyncStorage.getStore();
  if (store?.type !== 'request') return DEFAULT_LOCALE;
  return pickLocale(
    store.cookies.get(LOCALE_COOKIE)?.value,
    store.headers.get('accept-language'),
  );
}
