'use client';

import { useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';
import { useCan } from '@/hooks/use-can';
import { authErrorText } from '@/lib/auth/error-text';
import { createClient } from '@/lib/supabase/client';

export function DeleteAccountCard() {
  const t = useTranslations('Settings.security.delete');
  const { account, user } = useAuth();
  const canDelete = useCan('delete-account');
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [proven, setProven] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!canDelete) return null;

  /** A code by email, to be sure who this is. */
  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOtp({
      email: user!.email!,
      options: { shouldCreateUser: false },
    });
    if (error) setError(authErrorText(error));
    else setSent(true);
    setBusy(false);
  }

  async function handleDelete(event: React.FormEvent) {
    event.preventDefault();
    if (!sent) return sendCode();
    setBusy(true);
    setError(null);
    try {
      // A code works once. After a deletion that stopped halfway the field is
      // empty, and the proof of a few minutes ago still counts.
      if (code) {
        const { error } = await createClient().auth.verifyOtp({
          email: user!.email!,
          token: code,
          type: 'email',
        });
        if (error) {
          setError(authErrorText(error));
          setBusy(false);
          return;
        }
        setCode('');
        setProven(true);
      }
      // Many files take more than one request.
      for (let done = false; !done; ) {
        const res = await fetch('/api/account/delete', {
          method: 'POST',
        });
        const answer = await res.json().catch(() => ({}));
        if (!res.ok) {
          // Too long ago: start over with another code.
          if (res.status === 403) {
            setSent(false);
            setProven(false);
          }
          setError(answer.error || t('failed'));
          setBusy(false);
          return;
        }
        done = answer.done === true;
      }
      // The login is gone on the server; this forgets it here.
      await createClient().auth.signOut({ scope: 'local' });
      window.location.href = '/';
    } catch {
      setError(t('failed'));
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{t('title')}</h3>
          <p className="mt-1 max-w-[62ch] text-xs text-muted-foreground">{t('description')}</p>
        </div>
        <Button variant="destructive" className="shrink-0" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" />
          {t('button')}
        </Button>
      </CardContent>

      <AlertDialog
        open={open}
        onOpenChange={(next) => {
          if (busy) return;
          setOpen(next);
          setSent(false);
          setCode('');
          setProven(false);
          setError(null);
        }}
      >
        <AlertDialogContent>
          <form onSubmit={handleDelete} className="grid gap-4">
            <AlertDialogHeader>
              <AlertDialogTitle>{t('dialogTitle', { account: account?.name ?? '' })}</AlertDialogTitle>
              <AlertDialogDescription>{t('dialogDescription')}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="space-y-2">
              {!sent && (
                <p className="text-sm text-muted-foreground">
                  {t.rich('codeFirst', { email: user?.email ?? '', bdi: (text) => <bdi>{text}</bdi> })}
                </p>
              )}
              {sent && !proven && (
                <>
                  <Label htmlFor="delete-account-code">{t('code')}</Label>
                  <Input
                    id="delete-account-code"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 10))}
                    disabled={busy}
                    required
                    minLength={6}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'delete-account-error' : undefined}
                  />
                </>
              )}
              {error && (
                <p id="delete-account-error" role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={busy}>
                {t('cancel')}
              </AlertDialogCancel>
              <Button
                type="submit"
                variant={sent ? 'destructive' : 'default'}
                disabled={busy || (sent && !proven && code.length < 6)}
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {!sent ? t('sendCode') : busy ? t('deleting') : t('confirm')}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
