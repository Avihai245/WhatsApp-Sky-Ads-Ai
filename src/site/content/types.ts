import type { AppLocale } from '@/i18n/locales';

export interface ArticleText {
  title: string;
  /** For search results, and under the title in lists: up to 160 characters. */
  description: string;
  body: string;
}

export interface Article {
  slug: string;
  updated: string;
  /** A picture of the product above the text. */
  cover?: 'inbox' | 'broadcast';
  text: Record<AppLocale, ArticleText>;
  sources?: [title: string, url: string][];
}
