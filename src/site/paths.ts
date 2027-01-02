import type { AppLocale } from '@/i18n/locales';

// Hebrew lives at the root and English under /en, so that a search engine
// finds both. Also read by the middleware: keep it free of content.

export const SITE_HEADER = 'x-sky-site';

export const LEGAL_DOCS = [
  'terms',
  'privacy',
  'data-processing',
  'acceptable-use',
  'cancellation',
  'cookies',
  'accessibility',
] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];
export const isLegalDoc = (value: string): value is LegalDoc =>
  (LEGAL_DOCS as readonly string[]).includes(value);

export const SITE_SECTIONS = ['features', 'pricing', 'security', 'guides', 'blog', ...LEGAL_DOCS] as const;

/** The language of a site page, or null when the address is not the site's. */
export function siteLocale(pathname: string): AppLocale | null {
  const [first] = pathname.split('/').filter(Boolean);
  if (first === undefined) return 'he';
  if (first === 'en') return 'en';
  return (SITE_SECTIONS as readonly string[]).includes(first) ? 'he' : null;
}

/** `page` without a leading slash: '', 'pricing', 'blog/some-article'. */
export const sitePath = (locale: AppLocale, page = ''): string =>
  locale === 'he' ? `/${page}` : page ? `/en/${page}` : '/en';

export const siteOrigin = (): string =>
  process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://')
    ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
    : 'https://crm.skyadsai.com';
