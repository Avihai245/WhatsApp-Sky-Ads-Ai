import { getFormatter, getTranslations } from 'next-intl/server';
import { LogList } from '@/components/admin/log-list';
import { Panel } from '@/components/admin/parts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { listAdminSessions, requireAdmin } from '@/lib/admin/session';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { endSession } from '../../actions';

export default async function AdminSecurityPage() {
  const { sessionId } = await requireAdmin();
  const [sessions, log, t, format] = await Promise.all([
    listAdminSessions(),
    supabaseAdmin()
      .from('admin_log')
      .select('id, actor, action, details, created_at, accounts(name)')
      .order('created_at', { ascending: false })
      .limit(100),
    getTranslations('Admin.security'),
    getFormatter(),
  ]);
  if (log.error) throw log.error;
  return (
    <>
      <h1 className="page-title">{t('title')}</h1>
      <Panel title={t('sessions')} text={t('sessionsText')}>
        <ul className="flex flex-col divide-y divide-border">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="me-auto min-w-0 flex-1 basis-60">
                <bdi className="font-medium">{s.email}</bdi>
                <p className="text-muted-foreground">
                  {t('seen', {
                    at: format.dateTime(new Date(s.last_seen_at), { dateStyle: 'short', timeStyle: 'short' }),
                  })}
                </p>
                <p dir="ltr" className="truncate text-xs text-muted-foreground rtl:text-end">
                  {s.user_agent}
                </p>
              </div>
              {s.id === sessionId ? (
                <Badge>{t('thisOne')}</Badge>
              ) : (
                <form action={endSession}>
                  <input type="hidden" name="id" value={s.id} />
                  <Button type="submit" variant="outline" size="sm">
                    {t('end')}
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t('log')} text={t('logText')}>
        <LogList rows={log.data} />
      </Panel>
    </>
  );
}
