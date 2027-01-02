'use server';

import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, isLocale } from './locales';

/**
 * Saves the language on this device and, for a signed-in person, on their
 * profile, so a new device opens in it too.
 */
export async function setLocale(locale: string): Promise<void> {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    maxAge: LOCALE_COOKIE_MAX_AGE,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  // The emails about the login read it from the user itself.
  await supabase.auth.updateUser({ data: { locale } });
  const { error } = await supabase.from('profiles').update({ locale }).eq('user_id', user.id);
  if (error) console.error('[setLocale] saving to the profile failed:', error.message);
}
