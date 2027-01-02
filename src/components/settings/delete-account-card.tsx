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
import { createClient } from '@/lib/supabase/client';

export function DeleteAccountCard() {
  const t = useTranslations('Settings.security.delete');
  const { account } = useAuth();
  const canDelete = useCan('delete-account');
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!canDelete) return null;

  async function handleDelete(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // Many files take more than one request.
      for (let done = false; !done; ) {
        const res = await fetch('/api/account/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        });
        const answer = await res.json().catch(() => ({}));
        if (!res.ok) {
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
          setPassword('');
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
              <Label htmlFor="delete-account-password">{t('password')}</Label>
              <Input
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={busy}
                required
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'delete-account-error' : undefined}
              />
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
              <Button type="submit" variant="destructive" disabled={busy || !password}>
                {busy && <Loader2 className="size-4 animate-spin" />}
                {busy ? t('deleting') : t('confirm')}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
