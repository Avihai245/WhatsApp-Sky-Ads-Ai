import { enUS, he } from 'date-fns/locale';
import type { Locale } from 'date-fns';
import type { AppLocale } from './locales';

const dateLocales: Record<AppLocale, Locale> = { en: enUS, he };

/** Match date-fns labels to the app catalogue. */
export function getDateLocale(locale: string): Locale {
  return dateLocales[locale as AppLocale] ?? enUS;
}
