import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { catalogueFor } from '@app-catalogues';
import { SITE_HEADER } from '@/site/paths';
import { isLocale, LOCALE_COOKIE, pickLocale } from './locales';

export default getRequestConfig(async () => {
  const [cookieJar, headerList] = await Promise.all([cookies(), headers()]);
  // The website has its own texts, and its address decides the language.
  const site = headerList.get(SITE_HEADER);
  if (isLocale(site)) return { locale: site, messages: {}, timeZone: 'UTC' };
  const locale = pickLocale(
    cookieJar.get(LOCALE_COOKIE)?.value,
    headerList.get('accept-language'),
  );
  return { locale, messages: catalogueFor(locale), timeZone: 'UTC' };
});
