import en from '../../messages/en.json';
import he from '../../messages/he.json';
import type { AppLocale } from './locales';

// Server side of "@app-catalogues": every language, because one process
// answers requests in all of them. The browser gets catalogues.browser.ts
// instead (see next.config.ts) so it never downloads a language it does
// not show.

type Catalogue = typeof en;

const catalogues: Record<AppLocale, Catalogue> = { en, he: he as unknown as Catalogue };

export function catalogueFor(locale: AppLocale): Catalogue {
  return catalogues[locale];
}
