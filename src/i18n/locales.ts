/** Languages the product speaks. Adding one means adding messages/<id>.json. */
export const LOCALES = ['he', 'en'] as const;
export type AppLocale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: AppLocale = 'en';
export const LOCALE_COOKIE = 'sky_crm_locale';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Each language named in itself, for the picker. */
export const LOCALE_NAMES: Record<AppLocale, string> = {
  he: 'עברית',
  en: 'English',
};

/** The locale numbers, money and dates are written in. */
export const FORMAT_LOCALES: Record<AppLocale, string> = {
  he: 'he-IL',
  en: 'en-US',
};

export function isLocale(value: unknown): value is AppLocale {
  return (LOCALES as readonly unknown[]).includes(value);
}

export function directionOf(locale: string): 'rtl' | 'ltr' {
  return locale === 'he' ? 'rtl' : 'ltr';
}

/**
 * The saved choice if there is one, otherwise the first language the
 * browser asks for that we speak.
 */
export function pickLocale(
  saved: string | null | undefined,
  acceptLanguage: string | null | undefined,
): AppLocale {
  if (isLocale(saved)) return saved;
  const wanted = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => /^\s*q=([\d.]+)/.exec(p)?.[1]).find(Boolean);
      // "iw" is the old code for Hebrew, still sent by some Android devices.
      const language = tag.toLowerCase().split('-')[0].replace(/^iw$/, 'he');
      return { language, q: q === undefined ? 1 : Number(q) };
    })
    .filter((entry) => entry.q > 0)
    .sort((x, y) => y.q - x.q);
  return wanted.map((w) => w.language).find(isLocale) ?? DEFAULT_LOCALE;
}
