'use client';

import { useCallback, useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/hooks/use-auth';
import { CONVERSIONS, type Conversion } from '@/lib/conversions/names';
import { formatCurrency } from '@/lib/currency';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { SettingsPanelHead } from './settings-panel-head';

const TONE = {
  waiting: 'bg-muted text-muted-foreground',
  sending: 'bg-muted text-muted-foreground',
  sent: 'bg-ok-soft text-ok',
  failed: 'bg-bad-soft text-bad',
  unknown: 'bg-warn-soft text-warn',
} as const;

interface Report {
  id: string;
  event: Conversion;
  status: keyof typeof TONE;
  error: string | null;
  value: number | null;
  currency: string | null;
  happened_at: string;
  deals: { title: string } | null;
}

interface State {
  enabled: boolean;
  /** Turned on for another WhatsApp account than the one connected now. */
  changed: boolean;
  connected: boolean;
  reports: Report[];
}

async function read(accountId: string): Promise<State | null> {
  const db = createClient();
  const [settings, config, reports] = await Promise.all([
    db.from('conversion_settings').select('enabled, waba_id').eq('account_id', accountId).maybeSingle(),
    db.from('whatsapp_config').select('waba_id').eq('account_id', accountId).maybeSingle(),
    db
      .from('conversion_events')
      .select('id, event, status, error, value, currency, happened_at, deals(title)')
      .eq('account_id', accountId)
      .order('happened_at', { ascending: false })
      .limit(20)
      .overrideTypes<Report[], { merge: false }>(),
  ]);
  const failed = settings.error ?? config.error ?? reports.error;
  if (failed) {
    console.error('[conversions] could not be read:', failed.message);
    return null;
  }
  const on = settings.data?.enabled === true;
  const same = on && settings.data?.waba_id === config.data?.waba_id;
  return {
    enabled: same,
    changed: on && !same && Boolean(config.data?.waba_id),
    connected: Boolean(config.data?.waba_id),
    reports: reports.data ?? [],
  };
}

export function ConversionsPanel() {
  const t = useTranslations('Settings.conversions');
  const format = useFormatter();
  const { accountId, canEditSettings, profileLoading } = useAuth();
  const [state, setState] = useState<State | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!accountId || !canEditSettings) return;
    const found = await read(accountId);
    setFailed(!found);
    if (found) setState(found);
  }, [accountId, canEditSettings]);

  useEffect(() => {
    // Reads from the database, then sets what was found.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function save(enabled: boolean) {
    setBusy(true);
    try {
      const res = await fetch('/api/conversions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ enabled, agreed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || t('errors.failed'));
      } else {
        toast.success(t('saved'));
        setAsking(false);
        await load();
      }
    } catch {
      toast.error(t('errors.failed'));
    }
    setBusy(false);
  }

  return (
    <section className="max-w-3xl animate-in space-y-5 fade-in-50 duration-200">
      <SettingsPanelHead title={t('title')} description={t('description')} />
      {!profileLoading && !canEditSettings ? (
        <p className="text-sm text-muted-foreground">{t('adminOnly')}</p>
      ) : failed ? (
        <p role="alert" className="text-sm text-destructive">{t('errors.failed')}</p>
      ) : !state ? (
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p id="conversions-state" className="text-sm font-semibold">{t('state')}</p>
                  <p className={cn('mt-1 text-sm', state.changed ? 'text-warn' : 'text-muted-foreground')}>
                    {!state.connected
                      ? t('connectFirst')
                      : state.changed
                        ? t('changed')
                        : state.enabled
                          ? t('on')
                          : t('off')}
                  </p>
                </div>
                <Switch
                  aria-labelledby="conversions-state"
                  checked={state.enabled}
                  disabled={busy || (!state.connected && !state.enabled)}
                  onCheckedChange={(on) => {
                    if (!on) return void save(false);
                    setAgreed(false);
                    setAsking(true);
                  }}
                />
              </div>
              <div className="border-t border-border pt-4 text-sm">
                <p className="font-medium">{t('whenTitle')}</p>
                <ul className="mt-2 list-disc space-y-1 ps-5 text-muted-foreground">
                  {CONVERSIONS.map((event) => (
                    <li key={event}>{t(`when.${event}`)}</li>
                  ))}
                </ul>
                <p className="mt-2 text-muted-foreground">{t('delay')}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('historyTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              {state.reports.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('empty')}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('table.contact')}</TableHead>
                      <TableHead>{t('table.event')}</TableHead>
                      <TableHead>{t('table.status')}</TableHead>
                      <TableHead>{t('table.date')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.reports.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="max-w-48 truncate">{row.deals?.title}</TableCell>
                        <TableCell>
                          {t(`events.${row.event}`)}
                          {row.value && row.currency ? (
                            <bdi className="ms-1.5 text-muted-foreground">
                              {formatCurrency(row.value, row.currency)}
                            </bdi>
                          ) : null}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <Badge className={TONE[row.status]}>{t(`statuses.${row.status}`)}</Badge>
                          {row.error && row.status !== 'sent' ? (
                            <p className="mt-1 min-w-40 text-xs text-muted-foreground">
                              {t.has(`reasons.${row.error}`)
                                ? t(`reasons.${row.error}`)
                                : t('reasons.other')}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {format.dateTime(new Date(row.happened_at), { dateStyle: 'medium' })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={asking} onOpenChange={(open) => !busy && setAsking(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('agreeTitle')}</DialogTitle>
            <DialogDescription>{t('agreeText')}</DialogDescription>
          </DialogHeader>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              className="mt-0.5"
              checked={agreed}
              onCheckedChange={(value) => setAgreed(value === true)}
            />
            <span>{t('agree')}</span>
          </label>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>
              {t('cancel')}
            </Button>
            <Button disabled={busy || !agreed} onClick={() => save(true)}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('turnOn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
