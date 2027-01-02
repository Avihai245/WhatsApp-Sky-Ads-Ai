import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ActionForm, SubmitButton } from '@/components/action-form';
import { Panel } from '@/components/admin/parts';
import { TicketMessages } from '@/components/ticket-messages';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { requireAdmin } from '@/lib/admin/session';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { answerTicket } from '../../actions';

export default async function AdminSupportPage() {
  await requireAdmin();
  const t = await getTranslations('Admin.support');
  const { data, error } = await supabaseAdmin()
    .from('support_tickets')
    .select('id, account_id, subject, status, accounts(name), support_messages(id, from_us, body, created_at)')
    .neq('status', 'closed')
    // The ones that wait for us first, the oldest on top.
    .order('status', { ascending: false })
    .order('updated_at')
    .limit(50);
  if (error) throw error;
  return (
    <>
      <h1 className="page-title">{t('title')}</h1>
      {data.length === 0 && (
        <p className="glass rounded-[22px] p-8 text-center text-muted-foreground">{t('none')}</p>
      )}
      {data.map((ticket) => (
        <Panel
          key={ticket.id}
          title={
            <span className="flex flex-wrap items-center gap-2">
              {ticket.subject}
              <Badge className={ticket.status === 'waiting' ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok'}>
                {t(ticket.status)}
              </Badge>
            </span>
          }
          text={
            <Link href={`/admin/customers/${ticket.account_id}`}>
              {(ticket.accounts as unknown as { name: string } | null)?.name}
            </Link>
          }
        >
          <div className="flex flex-col gap-4">
            <TicketMessages messages={ticket.support_messages} />
            <ActionForm action={answerTicket}>
              <input type="hidden" name="id" value={ticket.id} />
              <Textarea name="body" rows={3} maxLength={5000} aria-label={t('answer')} placeholder={t('answer')} />
              <div className="flex gap-2">
                <SubmitButton>{t('send')}</SubmitButton>
                <SubmitButton variant="outline" name="close" value="true">
                  {t('close')}
                </SubmitButton>
              </div>
            </ActionForm>
          </div>
        </Panel>
      ))}
    </>
  );
}
