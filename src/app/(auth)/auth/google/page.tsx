'use client';

import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { backToLogin, takeGoogleAnswer } from '@/lib/auth/google';
import { createClient } from '@/lib/supabase/client';

/** Google sends people here. See src/lib/auth/google.ts. */
export default function GoogleReturnPage() {
  const t = useTranslations('SignInWays');
  const locale = useLocale();
  const started = useRef(false);

  useEffect(() => {
    // The answer can be read once, and React runs effects twice in dev.
    if (started.current) return;
    started.current = true;

    const answer = takeGoogleAnswer();
    if (answer.kind !== 'token') {
      window.location.replace(
        backToLogin(answer.next, answer.kind === 'failed' ? 'google' : undefined),
      );
      return;
    }
    void (async () => {
      const auth = createClient().auth;
      const { data, error } = await auth.signInWithIdToken({
        provider: 'google',
        token: answer.token,
        nonce: answer.nonce,
      });
      if (error) {
        console.warn('[auth/google] the sign-in was refused:', error.message);
        window.location.replace(backToLogin(answer.next, 'google'));
        return;
      }
      // The language of the emails about the login. Not worth stopping for.
      if (!data.user.user_metadata.locale) {
        await auth.updateUser({ data: { locale } }).catch(() => {});
      }
      window.location.replace(answer.next);
    })();
  }, [locale]);

  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      {t('entering')}
    </p>
  );
}
