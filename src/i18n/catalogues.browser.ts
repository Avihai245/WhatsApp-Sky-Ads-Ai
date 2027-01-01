import type { AppLocale } from './locales';

// Browser side of "@app-catalogues". The page's own language arrives with
// the page; LocaleProvider hands it over before anything else renders.

let messages: Record<string, unknown> = {};

export function setBrowserCatalogue(next: Record<string, unknown>): void {
  messages = next;
}

export function catalogueFor(_locale: AppLocale): Record<string, unknown> {
  return messages;
}
