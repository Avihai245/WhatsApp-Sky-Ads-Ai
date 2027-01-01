import { createTranslator } from 'next-intl';
import { catalogueFor } from '@app-catalogues';
import type { AppLocale } from '@/i18n/locales';
import { currentLocale } from './current-locale';

/**
 * Translator for code that runs outside React — API route handlers,
 * validators shared by client and server, starter templates, and so on.
 * Components should keep using `useTranslations` / `getTranslations`.
 *
 * `getT` itself is safe at the top of a module. The function it returns
 * looks the language up on every call, so call THAT at use time and never
 * while a module loads: one server process answers people in different
 * languages.
 */

export type TranslateValues = Record<string, string | number | Date>;
export type Translate = (key: string, values?: TranslateValues) => string;

export function getT(namespace: string): Translate {
  const cache = new Map<AppLocale, { messages: unknown; t: Translate }>();
  return (key, values) => {
    const locale = currentLocale();
    const messages = catalogueFor(locale);
    let entry = cache.get(locale);
    if (entry?.messages !== messages) {
      const t = createTranslator({
        locale,
        messages: messages as unknown as Record<string, never>,
        namespace: namespace as never,
      }) as unknown as Translate;
      entry = { messages, t };
      cache.set(locale, entry);
    }
    return entry!.t(key, values);
  };
}
