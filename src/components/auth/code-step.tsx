'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authErrorText } from '@/lib/auth/error-text';
import { createClient } from '@/lib/supabase/client';

/** Supabase sends one address a code once a minute. */
const RESEND_AFTER_S = 60;

interface CodeStepProps {
  email: string;
  /** When the last code went out. */
  sentAt: number;
  /** Where to go once signed in. */
  next: string;
  /** Sends another code. Answers with an error to show, or null. */
  resend: () => Promise<string | null>;
  onBack: () => void;
}

/** The code from the email. The right one signs in. */
export function CodeStep({ email, sentAt, next, resend, onBack }: CodeStepProps) {
  const t = useTranslations('SignInWays');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [wait, setWait] = useState(RESEND_AFTER_S);

  useEffect(() => {
    const tick = () =>
      setWait(Math.max(0, Math.ceil(RESEND_AFTER_S - (Date.now() - sentAt) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setResent(false);
    const { error } = await createClient().auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) {
      setError(authErrorText(error));
      setBusy(false);
      return;
    }
    // A full page load, so that the server sees the new cookies (issue #365).
    window.location.href = next;
  }

  async function again() {
    setBusy(true);
    setError(null);
    setResent(false);
    const problem = await resend();
    setBusy(false);
    setError(problem);
    setResent(!problem);
    if (!problem) setCode('');
  }

  return (
    <form onSubmit={verify} className="flex flex-col gap-4">
      {error && (
        <div role="alert" className="rounded-lg border border-bad/25 bg-bad-soft px-4 py-3 text-sm text-bad">
          {error}
        </div>
      )}
      {resent && (
        <p role="status" className="text-center text-sm text-muted-foreground">
          {t('resent')}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="code" className="text-muted-foreground">
          {t('codeLabel')}
        </Label>
        <Input
          id="code"
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          // The length is a setting in Supabase: 6 to 10 digits.
          minLength={6}
          maxLength={10}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 10))}
          className="text-center text-lg tracking-[.3em]"
        />
      </div>
      <Button type="submit" disabled={busy || code.length < 6} className="w-full">
        {busy ? t('checking') : t('enter')}
      </Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack} disabled={busy}>
          {t('changeEmail')}
        </Button>
        <Button type="button" variant="ghost" onClick={again} disabled={busy || wait > 0}>
          {wait > 0 ? t('resendIn', { seconds: wait }) : t('resend')}
        </Button>
      </div>
    </form>
  );
}
