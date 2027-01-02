import type { AppLocale } from '@/i18n/locales';
import { ARTICLES, GUIDES } from './content';
import type { Article } from './content/types';
import { legalText } from './content/legal';
import { isLegalDoc, LEGAL_DOCS, type LegalDoc } from './paths';
import { SITE_TEXT } from './text';

const MAIN = ['features', 'pricing', 'security'] as const;

export type SitePage = {
  locale: AppLocale;
  /** The address without the language: '', 'pricing', 'blog/some-article'. */
  path: string;
  title: string;
  description: string;
} & (
  | { kind: 'home' | (typeof MAIN)[number] }
  | { kind: 'list'; list: 'guides' | 'blog' }
  | { kind: 'article'; list: 'guides' | 'blog'; article: Article }
  | { kind: 'legal'; doc: LegalDoc }
);

const plain = (text: string) => text.replaceAll('**', '');
const upTo = (text: string, length: number) =>
  text.length <= length ? text : `${text.slice(0, text.lastIndexOf(' ', length - 1))}…`;

/** What lives at an address, or null. */
export function findPage(slug: readonly string[] = []): SitePage | null {
  const locale: AppLocale = slug[0] === 'en' ? 'en' : 'he';
  const parts = locale === 'en' ? slug.slice(1) : slug;
  const [first, second, ...rest] = parts;
  if (rest.length) return null;
  const text = SITE_TEXT[locale];
  const base = { locale, path: parts.join('/') };
  const meta = (from: { metaTitle: string; metaDescription: string }) => ({
    title: from.metaTitle,
    description: from.metaDescription,
  });
  if (first === undefined) return { ...base, kind: 'home', ...meta(text.home) };
  if (first === 'guides' || first === 'blog') {
    if (second === undefined) return { ...base, kind: 'list', list: first, ...meta(text[first]) };
    const article = (first === 'guides' ? GUIDES : ARTICLES).find(({ slug: each }) => each === second);
    if (!article) return null;
    const { title, description } = article.text[locale];
    return { ...base, kind: 'article', list: first, article, title: `${title} | Sky CRM`, description };
  }
  if (second !== undefined) return null;
  if (isLegalDoc(first)) {
    const { title, short } = legalText(locale, first);
    return { ...base, kind: 'legal', doc: first, title: `${title} | Sky CRM`, description: upTo(plain(short), 160) };
  }
  const kind = MAIN.find((each) => each === first);
  return kind ? { ...base, kind, ...meta(text[kind]) } : null;
}

/** Every page, without the language, and when its text last changed. */
export const allPages = (): { path: string; updated?: string }[] => [
  { path: '' },
  ...MAIN.map((path) => ({ path })),
  { path: 'guides' },
  { path: 'blog' },
  ...GUIDES.map(({ slug, updated }) => ({ path: `guides/${slug}`, updated })),
  ...ARTICLES.map(({ slug, updated }) => ({ path: `blog/${slug}`, updated })),
  ...LEGAL_DOCS.map((path) => ({ path })),
];
