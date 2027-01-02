import type { AppLocale } from '@/i18n/locales';
import { en } from './en';
import { he } from './he';
import type { SiteText } from './types';

export type { SiteText } from './types';
export const SITE_TEXT: Record<AppLocale, SiteText> = { he, en };
