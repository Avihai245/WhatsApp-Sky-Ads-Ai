import { FORMAT_LOCALES } from '@/i18n/locales';
import { currentLocale } from './current-locale';

/** The locale to write numbers and money in for whoever is looking. */
export function formatLocale(): string {
  return FORMAT_LOCALES[currentLocale()];
}
