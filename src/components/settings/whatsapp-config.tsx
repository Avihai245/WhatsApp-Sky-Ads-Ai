'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Check, ExternalLink, Loader2, RefreshCw, Unplug } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/hooks/use-auth';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { ConnectError } from '@/lib/whatsapp/connect-error';
import {
  loadSignup,
  openSignup,
  SignupError,
  type SignupWindow,
} from '@/lib/whatsapp/embedded-signup';
import type { QualityRating } from '@/lib/whatsapp/phone-health';
import { SettingsPanelHead } from './settings-panel-head';

interface ConnectedNumber {
  phone: string | null;
  name: string | null;
  onPhoneApp: boolean;
  connectedAt: string | null;
  keepMedia: boolean;
  quality: QualityRating;
  problem: ConnectError | null;
}

interface Connection {
  signup: SignupWindow | null;
  number: ConnectedNumber | null;
}

/** An answer of the server that is not a success. */
class RequestError extends Error {
  constructor(
    message: string,
    readonly detail?: string,
  ) {
    super(message);
  }
}

async function call(path: string, method: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new RequestError(data.error, data.detail);
  return data;
}

const MANAGER_URL = 'https://business.facebook.com/wa/manage/home/';

export function WhatsAppConfig() {
  const t = useTranslations('Settings.whatsapp');
  const { canEditSettings } = useAuth();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; detail?: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setConnection(await call('/api/whatsapp/config', 'GET'));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const signup = connection?.signup;
  useEffect(() => {
    if (signup && canEditSettings) loadSignup(signup).catch(() => {});
  }, [signup, canEditSettings]);

  async function connect(send: () => Promise<{ phone: string | null }>) {
    setBusy(true);
    setProblem(null);
    try {
      const { phone } = await send();
      toast.success(t('connectedToast', { phone: `\u2066${phone ?? ''}\u2069` }));
      // Templates approved in the past are usable right away.
      void fetch('/api/whatsapp/templates/sync', { method: 'POST' }).catch(() => {});
    } catch (err) {
      if (err instanceof SignupError) {
        const text = {
          window: t('windowFailed'),
          closed: t('notFinished'),
          no_details: t('noDetails'),
          meta: t('metaSaid', { text: err.message }),
        }[err.reason];
        setProblem({ text });
      } else {
        const known = err instanceof RequestError;
        setProblem({
          text: (known && err.message) || t('failed'),
          detail: known ? err.detail : undefined,
        });
      }
    } finally {
      await load();
      setBusy(false);
    }
  }

  const connectWithMeta = () =>
    connect(async () => call('/api/whatsapp/config', 'POST', await openSignup(signup!)));

  return (
    <section className="animate-in fade-in-50 duration-200">
      <SettingsPanelHead title={t('title')} description={t('description')} />
      {failed ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
            {t('loadFailed')}
            <Button variant="outline" onClick={load}>
              <RefreshCw className="size-4" />
              {t('check')}
            </Button>
          </CardContent>
        </Card>
      ) : !connection ? (
        <div className="flex justify-center py-12">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="max-w-2xl space-y-4">
          {problem && (
            <div role="alert" className="rounded-xl border border-bad/25 bg-bad-soft p-4 text-sm text-bad">
              <p>{problem.text}</p>
              {problem.detail && (
                <p className="mt-1 text-xs" dir="auto">
                  {t('metaSaid', { text: problem.detail })}
                </p>
              )}
            </div>
          )}

          {connection.number ? (
            <NumberCard
              number={connection.number}
              busy={busy}
              canEdit={canEditSettings}
              onCheck={load}
              onReconnect={signup ? connectWithMeta : null}
              onPin={(pin) => connect(() => call('/api/whatsapp/config/register', 'POST', { pin }))}
              onDisconnected={load}
            />
          ) : canEditSettings && signup ? (
            <ConnectCard busy={busy} onConnect={connectWithMeta} />
          ) : null}

          {canEditSettings && !signup && (!connection.number || connection.number.problem) && (
            <ManualCard
              busy={busy}
              onConnect={(values) => connect(() => call('/api/whatsapp/config', 'POST', values))}
            />
          )}

          {!canEditSettings && <p className="text-sm text-muted-foreground">{t('adminOnly')}</p>}

          {connection.number && (
            <>
              <PaymentCard />
              <MediaCard on={connection.number.keepMedia} canEdit={canEditSettings} />
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ConnectCard({ busy, onConnect }: { busy: boolean; onConnect: () => void }) {
  const t = useTranslations('Settings.whatsapp');
  return (
    <Card>
      <CardContent className="space-y-5">
        <div>
          <h3 className="text-base font-semibold text-foreground">{t('connectTitle')}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t('connectText')}</p>
        </div>
        <ul className="space-y-2.5 text-sm text-foreground">
          {(['need1', 'need2', 'need3'] as const).map((key) => (
            <li key={key} className="flex gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-ok" />
              {t(key)}
            </li>
          ))}
        </ul>
        <Button onClick={onConnect} disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {busy ? t('connecting') : t('connect')}
        </Button>
      </CardContent>
    </Card>
  );
}

function NumberCard({
  number,
  busy,
  canEdit,
  onCheck,
  onReconnect,
  onPin,
  onDisconnected,
}: {
  number: ConnectedNumber;
  busy: boolean;
  canEdit: boolean;
  onCheck: () => Promise<void>;
  onReconnect: (() => void) | null;
  onPin: (pin: string) => void;
  onDisconnected: () => Promise<void>;
}) {
  const t = useTranslations('Settings.whatsapp');
  const format = useFormatter();
  const [checking, setChecking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [pin, setPin] = useState('');

  async function disconnect() {
    setLeaving(true);
    try {
      await call('/api/whatsapp/config', 'DELETE');
      toast.success(t('disconnected'));
      setAsking(false);
      await onDisconnected();
    } catch (err) {
      toast.error((err instanceof Error && err.message) || t('failed'));
    } finally {
      setLeaving(false);
    }
  }

  const facts = [
    `${t('quality')}: ${t(`qualityValue.${number.quality}`)}`,
    number.connectedAt &&
      t('since', { date: format.dateTime(new Date(number.connectedAt), { dateStyle: 'medium' }) }),
    number.onPhoneApp && t('onPhoneApp'),
  ].filter(Boolean);

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xl font-semibold text-foreground" dir="ltr">
              {number.phone ?? '-'}
            </p>
            {number.name && <p className="text-sm text-muted-foreground">{number.name}</p>}
          </div>
          <Badge
            className={cn(
              number.problem ? 'border-bad/25 bg-bad-soft text-bad' : 'border-ok/25 bg-ok-soft text-ok',
            )}
          >
            {number.problem ? t('problem') : t('connected')}
          </Badge>
        </div>

        {number.problem ? (
          <p className="text-sm text-foreground">{t(`errors.${number.problem}`)}</p>
        ) : (
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
            {facts.map((fact) => (
              <li key={String(fact)}>{fact}</li>
            ))}
          </ul>
        )}

        {canEdit && number.problem === 'pin' && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              onPin(pin);
            }}
          >
            <Label htmlFor="wa-pin">{t('pinLabel')}</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="wa-pin"
                dir="ltr"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                aria-describedby="wa-pin-hint"
                className="w-36 tracking-[0.3em]"
              />
              <Button type="submit" disabled={busy || pin.length !== 6}>
                {busy && <Loader2 className="size-4 animate-spin" />}
                {t('pinSend')}
              </Button>
            </div>
            <p id="wa-pin-hint" className="text-xs text-muted-foreground">
              {t('pinHint')}
            </p>
          </form>
        )}

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {canEdit && number.problem && number.problem !== 'pin' && onReconnect && (
            <Button onClick={onReconnect} disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {t('reconnect')}
            </Button>
          )}
          <Button
            variant="outline"
            disabled={checking}
            onClick={async () => {
              setChecking(true);
              await onCheck();
              setChecking(false);
            }}
          >
            <RefreshCw className={cn('size-4', checking && 'animate-spin')} />
            {t('check')}
          </Button>
          {canEdit && (
            <Button variant="destructive" onClick={() => setAsking(true)}>
              <Unplug className="size-4" />
              {t('disconnect')}
            </Button>
          )}
        </div>
      </CardContent>

      <AlertDialog open={asking} onOpenChange={(open) => !leaving && setAsking(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('disconnectTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('disconnectText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={leaving}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={disconnect} disabled={leaving}>
              {leaving && <Loader2 className="size-4 animate-spin" />}
              {t('disconnect')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function ManualCard({
  busy,
  onConnect,
}: {
  busy: boolean;
  onConnect: (values: { phone_number_id: string; waba_ids: string[]; access_token: string }) => void;
}) {
  const t = useTranslations('Settings.whatsapp');
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [token, setToken] = useState('');
  const fields = [
    { id: 'wa-phone-id', label: t('phoneNumberId'), value: phoneNumberId, set: setPhoneNumberId },
    { id: 'wa-waba-id', label: t('wabaId'), value: wabaId, set: setWabaId },
    { id: 'wa-token', label: t('token'), value: token, set: setToken, type: 'password' },
  ];
  return (
    <Card>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onConnect({
              phone_number_id: phoneNumberId.trim(),
              waba_ids: [wabaId.trim()],
              access_token: token.trim(),
            });
          }}
        >
          <div>
            <h3 className="text-base font-semibold text-foreground">{t('manualTitle')}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t('manualText')}</p>
          </div>
          {fields.map((field) => (
            <div key={field.id} className="space-y-1.5">
              <Label htmlFor={field.id}>{field.label}</Label>
              <Input
                id={field.id}
                dir="ltr"
                type={field.type ?? 'text'}
                autoComplete="off"
                required
                value={field.value}
                onChange={(e) => field.set(e.target.value)}
              />
            </div>
          ))}
          <Button type="submit" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {busy ? t('connecting') : t('manualTitle')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PaymentCard() {
  const t = useTranslations('Settings.whatsapp');
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t('paymentTitle')}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t('paymentText')}</p>
        </div>
        <a
          href={MANAGER_URL}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ variant: 'outline' }), 'shrink-0')}
        >
          <ExternalLink className="size-4" />
          {t('openManager')}
        </a>
      </CardContent>
    </Card>
  );
}

function MediaCard({ on, canEdit }: { on: boolean; canEdit: boolean }) {
  const t = useTranslations('Settings.whatsapp');
  const { accountId } = useAuth();
  const [keep, setKeep] = useState(on);

  async function change(next: boolean) {
    setKeep(next);
    const { error } = await createClient()
      .from('whatsapp_config')
      .update({ mirror_inbound_media: next })
      .eq('account_id', accountId);
    if (error) {
      setKeep(!next);
      toast.error(t('failed'));
    }
  }

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-4">
        <div>
          <h3 id="wa-media" className="text-sm font-semibold text-foreground">
            {t('mediaTitle')}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{t('mediaText')}</p>
          {!keep && <p className="mt-2 text-sm text-warn">{t('mediaOff')}</p>}
        </div>
        <Switch checked={keep} onCheckedChange={change} disabled={!canEdit} aria-labelledby="wa-media" />
      </CardContent>
    </Card>
  );
}
