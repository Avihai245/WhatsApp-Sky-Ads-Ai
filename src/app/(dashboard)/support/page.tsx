import { getTranslations } from 'next-intl/server';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Panel } from '@/components/admin/parts';
import { TicketMessages } from '@/components/ticket-messages';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { createClient } from '@/lib/supabase/server';
import { ask } from './actions';

export default async function SupportPage() {
  const t = await getTranslations('Support');
  // Read as the person: the database shows only their own business's.
  const { data, error } = await (await createClient())
    .from('support_tickets')
    .select('id, subject, status, support_messages(id, from_us, body, created_at)')
    .order('updated_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <Panel title={t('title')} text={t('text')}>
        <ActionForm action={ask}>
          <Label htmlFor="subject">{t('subject')}</Label>
          <Input id="subject" name="subject" required minLength={3} maxLength={150} />
          <Label htmlFor="body">{t('body')}</Label>
          <Textarea id="body" name="body" required rows={5} maxLength={5000} />
          <SubmitButton className="self-start">{t('send')}</SubmitButton>
        </ActionForm>
      </Panel>
      {data.map((ticket) => (
        <Panel
          key={ticket.id}
          title={
            <span className="flex flex-wrap items-center gap-2">
              {ticket.subject}
              <Badge variant={ticket.status === 'answered' ? 'default' : 'secondary'}>
                {t(ticket.status)}
              </Badge>
            </span>
          }
        >
          <div className="flex flex-col gap-4">
            <TicketMessages messages={ticket.support_messages} />
            <ActionForm action={ask}>
              <input type="hidden" name="id" value={ticket.id} />
              <Textarea name="body" required rows={2} maxLength={5000} aria-label={t('more')} placeholder={t('more')} />
              <SubmitButton variant="outline" className="self-start">
                {t('send')}
              </SubmitButton>
            </ActionForm>
          </div>
        </Panel>
      ))}
    </div>
  );
}
