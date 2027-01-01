// The server answers each person in their own language. This runs against the
// real build because `currentLocale` reads a store that is internal to Next.

import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import he from '../../messages/he.json';

const APP_URL = process.env.ISOLATION_APP_URL ?? 'http://127.0.0.1:3100';

async function errorFor(headers: Record<string, string>) {
  const res = await fetch(`${APP_URL}/api/account/members`, { headers });
  return ((await res.json()) as { error: string }).error;
}

describe('server language', () => {
  const english = en.LibErrors.auth.unauthorized;
  const hebrew = he.LibErrors.auth.unauthorized;

  it('follows the cookie, then the browser, then English', async () => {
    expect(hebrew).not.toBe(english);
    expect(await errorFor({ cookie: 'sky_crm_locale=he' })).toBe(hebrew);
    expect(await errorFor({ cookie: 'sky_crm_locale=en', 'accept-language': 'he-IL' })).toBe(english);
    expect(await errorFor({ 'accept-language': 'he-IL,he;q=0.9' })).toBe(hebrew);
    expect(await errorFor({})).toBe(english);
  });

  it('keeps simultaneous requests apart', async () => {
    const answers = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        errorFor({ cookie: `sky_crm_locale=${i % 2 ? 'he' : 'en'}` }),
      ),
    );
    expect(answers).toEqual(answers.map((_, i) => (i % 2 ? hebrew : english)));
  });

  it('serves pages in the right direction', async () => {
    const page = async (locale: string) =>
      (await fetch(`${APP_URL}/login`, { headers: { cookie: `sky_crm_locale=${locale}` } })).text();
    expect(await page('he')).toMatch(/<html[^>]*lang="he"[^>]*dir="rtl"/);
    expect(await page('en')).toMatch(/<html[^>]*lang="en"[^>]*dir="ltr"/);
  });
});
