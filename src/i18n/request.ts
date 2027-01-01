import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { catalogueFor } from '@app-catalogues';
import { LOCALE_COOKIE, pickLocale } from './locales';

export default getRequestConfig(async () => {
  const [cookieJar, headerList] = await Promise.all([cookies(), headers()]);
  const locale = pickLocale(
    cookieJar.get(LOCALE_COOKIE)?.value,
    headerList.get('accept-language'),
  );
  return { locale, messages: catalogueFor(locale), timeZone: 'UTC' };
});
