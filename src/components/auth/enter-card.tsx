'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MailCheck, UsersRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { CodeStep } from '@/components/auth/code-step';
import { GoogleButton } from '@/components/auth/google-button';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AppLocale } from '@/i18n/locales';
import { authErrorText } from '@/lib/auth/error-text';
import { createClient } from '@/lib/supabase/client';
import { sitePath } from '@/site/paths';

/** What /auth/callback and /auth/google say went wrong, by `?error=`. */
const LINK_ERRORS: Record<string, string> = {
  link_expired: 'linkExpired',
  link_invalid: 'linkInvalid',
  google: 'googleFailed',
};

/**
 * Signing in and signing up: with Google or with a code by email. There are no
 * passwords. Both ways open an account for somebody new on both pages, so
 * that nobody has to know which of the two they need.
 */
export function EnterCard({ mode }: { mode: 'login' | 'signup' }) {
  const searchParams = useSearchParams();
  // Somebody who came from an invitation goes back to it, to accept.
  const inviteToken = searchParams.get('invite');
  const linkError = LINK_ERRORS[searchParams.get('error') ?? ''];
  const login = mode === 'login';
  const tLogin = useTranslations('LoginPage');
  const tSignup = useTranslations('SignupPage');
  const t = useTranslations('SignInWays');
  const locale = useLocale() as AppLocale;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<{ email: string; at: number } | null>(null);
  const [onCode, setOnCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const next = inviteToken ? `/join/${encodeURIComponent(inviteToken)}` : '/dashboard';
  const invite = inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : '';

  // Only for somebody new: Supabase keeps what an existing person has. The
  // language is for the emails about the login.
  const data = { ...(fullName.trim() && { full_name: fullName.trim() }), locale };
  async function sendCode(to: string): Promise<string | null> {
    const { error } = await createClient().auth.signInWithOtp({
      email: to,
      options: { data },
    });
    if (error) return authErrorText(error);
    setSent({ email: to, at: Date.now() });
    return null;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const to = email.trim();
    // Going back and forth does not ask for a second code within the minute.
    const stillGood = sent?.email === to && Date.now() - sent.at < 60_000;
    const problem = stillGood ? null : await sendCode(to);
    setError(problem);
    setOnCode(!problem);
    setLoading(false);
  }

  if (onCode && sent) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <MailCheck className="h-6 w-6 text-primary" />
          </div>
          <CardTitle role="heading" aria-level={1} className="text-xl text-foreground">
            {t('codeTitle')}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {t.rich('codeSent', {
              email: sent.email,
              strong: (chunks) => <bdi className="text-foreground">{chunks}</bdi>,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CodeStep
            email={sent.email}
            sentAt={sent.at}
            next={next}
            resend={() => sendCode(sent.email)}
            onBack={() => setOnCode(false)}
          />
        </CardContent>
      </Card>
    );
  }

  const title = login
    ? tLogin(inviteToken ? 'titleAccept' : 'titleWelcome')
    : tSignup(inviteToken ? 'titleJoin' : 'title');
  const description = login
    ? tLogin(inviteToken ? 'descAccept' : 'descWelcome')
    : tSignup(inviteToken ? 'descJoin' : 'desc');

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="items-center text-center">
        {inviteToken && (
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-soft">
            <UsersRound className="h-6 w-6 text-primary" />
          </div>
        )}
        <CardTitle role="heading" aria-level={1} className="text-xl text-foreground">
          {title}
        </CardTitle>
        <CardDescription className="text-muted-foreground">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {linkError && !error && (
          <div className="mb-5 rounded-lg border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-warn">
            {tLogin(linkError)}
          </div>
        )}
        <GoogleButton next={next} />
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <div role="alert" className="rounded-lg border border-bad/25 bg-bad-soft px-4 py-3 text-sm text-bad">
              {error}
            </div>
          )}

          {!login && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="fullName" className="text-muted-foreground">
                {tSignup('fullNameLabel')}
              </Label>
              <Input
                id="fullName"
                type="text"
                autoComplete="name"
                placeholder={tSignup('fullNamePlaceholder')}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="email" className="text-muted-foreground">
              {tLogin('emailLabel')}
            </Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={tLogin('emailPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full disabled:opacity-50">
            {loading ? t('sending') : t('sendCode')}
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          {t.rich('terms', {
            terms: (text) => (
              <a href={sitePath(locale, 'terms')} target="_blank" className="underline underline-offset-4">
                {text}
              </a>
            ),
            privacy: (text) => (
              <a href={sitePath(locale, 'privacy')} target="_blank" className="underline underline-offset-4">
                {text}
              </a>
            ),
          })}
        </p>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {login ? tLogin('noAccount') : tSignup('haveAccount')}{' '}
          <Link
            href={(login ? '/signup' : '/login') + invite}
            className="text-primary underline underline-offset-4 hover:text-primary/80"
          >
            {login ? tLogin('createAccount') : tSignup('signIn')}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
