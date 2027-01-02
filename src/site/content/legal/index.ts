import type { AppLocale } from '@/i18n/locales';
import type { LegalDoc } from '../../paths';
import { en } from './en';
import { he } from './he';

export const COMPANY = { name: 'Sky Ads Ai LLC', email: 'office@skyadsai.com', city: 'Las Vegas', region: 'NV', country: 'US' };

export const LEGAL_UPDATED = '2027-01-02';

export interface LegalText {
  title: string;
  /** What it says in short, in plain words. */
  short: string;
  body: string;
}
export type LegalDocs = Record<LegalDoc, LegalText>;

const TEXT: Record<AppLocale, LegalDocs> = { en, he };

export const legalText = (locale: AppLocale, doc: LegalDoc): LegalText => TEXT[locale][doc];
