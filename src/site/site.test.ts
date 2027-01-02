import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES } from '@/i18n/locales';
import { ARTICLES, GUIDES } from './content';
import { legalText } from './content/legal';
import { allPages, findPage } from './find-page';
import { headings } from './markdown';
import { LEGAL_DOCS, siteLocale, sitePath } from './paths';
import { SITE_TEXT } from './text';

const slugOf = (path: string) => path.split('/').filter(Boolean);
const articles = [...GUIDES, ...ARTICLES];

const bodies = LOCALES.flatMap((locale) => [
  ...articles.map(({ slug, text }) => ({ name: `${slug} ${locale}`, locale, body: text[locale].body })),
  ...LEGAL_DOCS.map((doc) => ({ name: `${doc} ${locale}`, locale, body: legalText(locale, doc).body })),
]);

/** Every key with the kind of its value and, for lists, the length. */
function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, shape(each)]));
  return typeof value;
}

describe('the website', () => {
  it.each(LOCALES)('finds every page in %s', (locale) => {
    for (const { path } of allPages()) {
      const address = sitePath(locale, path);
      const page = findPage(slugOf(address));
      expect(page, address).toMatchObject({ locale, path });
      expect(siteLocale(address), address).toBe(locale);
      expect(page!.description.length, address).toBeGreaterThan(40);
      expect(page!.description.length, address).toBeLessThanOrEqual(165);
    }
  });

  it('has no two pages with the same title', () => {
    const titles = LOCALES.flatMap((locale) => allPages().map(({ path }) => findPage(slugOf(sitePath(locale, path)))!.title));
    expect(new Set(titles).size).toBe(titles.length);
  });

  it.each(['/nothing', '/en/nothing', '/pricing/more', '/blog/nothing', '/blog/whatsapp-consent/more', '/guides/whatsapp-consent'])(
    'has nothing at %s',
    (address) => expect(findPage(slugOf(address))).toBeNull(),
  );

  it('leaves the addresses of the app alone', () => {
    for (const address of ['/dashboard', '/login', '/api/health', '/english', '/join/abc', '/auth/callback'])
      expect(siteLocale(address)).toBeNull();
    for (const { path } of allPages())
      for (const group of ['(dashboard)', '(auth)', '(admin)', '.'])
        expect(path && existsSync(join('src/app', group, slugOf(path)[0])), path).toBeFalsy();
  });

  it('says the same things in both languages', () => {
    // Only the note that the English legal text decides is missing in English.
    const text = (locale: 'he' | 'en') => shape({ ...SITE_TEXT[locale], legal: null });
    expect(text('en')).toEqual(text('he'));
    for (const { slug, text: both } of articles) {
      expect(headings(both.en.body).length, slug).toBe(headings(both.he.body).length);
    }
    for (const doc of LEGAL_DOCS)
      expect(headings(legalText('en', doc).body).map(({ id }) => id), doc).toEqual(
        headings(legalText('he', doc).body).map(({ id }) => id),
      );
  });

  it.each(bodies)('links only to pages that exist, in the same language: $name', ({ body, locale }) => {
    for (const [, href] of body.matchAll(/\]\(([^)]+)\)/g)) {
      if (href.startsWith('https://')) continue;
      const [path, anchor] = href.split('#');
      const page = findPage(slugOf(path));
      expect(page?.locale, href).toBe(locale);
      if (anchor && page?.kind === 'legal')
        expect(headings(legalText(locale, page.doc).body).map(({ id }) => id), href).toContain(anchor);
    }
  });

  it.each(bodies)('has no leftovers in $name', ({ body }) => {
    expect(body).not.toMatch(/undefined|Sky Sign|\bTODO\b|\{\{#|—/);
  });
});
