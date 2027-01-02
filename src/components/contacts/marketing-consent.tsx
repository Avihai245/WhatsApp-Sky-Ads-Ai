'use client';

import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Switch } from '@/components/ui/switch';
import { useAuth } from '@/hooks/use-auth';
import { canSendMessages } from '@/lib/auth/roles';
import type { StoppedBy } from '@/lib/contacts/marketing-stop';
import { createClient } from '@/lib/supabase/client';

interface Stop {
  marketing_stopped_at: string | null;
  marketing_stopped_by: StoppedBy | null;
}

/** Whether marketing may be sent to this person, and who said no. */
export function MarketingConsent({ contactId }: { contactId: string }) {
  const t = useTranslations('Contacts.marketing');
  const format = useFormatter();
  const { accountRole } = useAuth();
  const [found, setFound] = useState<(Stop & { id: string }) | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    void createClient()
      .from('contacts')
      .select('id, marketing_stopped_at, marketing_stopped_by')
      .eq('id', contactId)
      .maybeSingle()
      .then(({ data }) => {
        if (current) setFound(data);
      });
    return () => {
      current = false;
    };
  }, [contactId]);

  if (found?.id !== contactId) return null;

  async function change(allowed: boolean) {
    setBusy(true);
    const next: Stop = allowed
      ? { marketing_stopped_at: null, marketing_stopped_by: null }
      : { marketing_stopped_at: new Date().toISOString(), marketing_stopped_by: 'team' };
    const { data, error } = await createClient()
      .from('contacts')
      .update(next)
      .eq('id', contactId)
      .select('id, marketing_stopped_at, marketing_stopped_by')
      .maybeSingle();
    if (error || !data) toast.error(t('failed'));
    else setFound(data);
    setBusy(false);
  }

  const { marketing_stopped_at: at, marketing_stopped_by: by } = found;
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg bg-muted px-3 py-2">
      <div className="min-w-0">
        <p id={`marketing-${contactId}`} className="text-sm font-medium text-foreground">
          {t('title')}
        </p>
        <p className={at ? 'text-xs text-warn' : 'text-xs text-muted-foreground'}>
          {at
            ? t(`stopped.${by ?? 'team'}`, {
                date: format.dateTime(new Date(at), { dateStyle: 'medium' }),
              })
            : t('allowed')}
        </p>
      </div>
      <Switch
        aria-labelledby={`marketing-${contactId}`}
        checked={!at}
        disabled={busy || !accountRole || !canSendMessages(accountRole)}
        onCheckedChange={change}
      />
    </div>
  );
}
