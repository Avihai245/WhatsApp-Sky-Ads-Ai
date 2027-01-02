import { getFormatter, getTranslations } from 'next-intl/server';

interface LogRow {
  id: string;
  actor: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
  accounts?: unknown;
}

export async function LogList({ rows }: { rows: LogRow[] }) {
  const t = await getTranslations('Admin.log');
  const format = await getFormatter();
  if (rows.length === 0) return <p className="text-muted-foreground">{t('empty')}</p>;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {rows.map((row) => {
        const business = (row.accounts as { name?: string } | null)?.name;
        const { dollars, note, plan } = row.details;
        const extra = [
          business,
          typeof dollars === 'number' ? `\u2066$${dollars}\u2069` : null,
          note,
          plan,
        ].filter(Boolean);
        return (
          <li key={row.id} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-2.5">
            <span>
              {t(`actions.${row.action}`)}
              {extra.length > 0 && (
                <span className="text-muted-foreground"> ({extra.join(', ')})</span>
              )}
            </span>
            <span className="text-muted-foreground">
              <bdi>{row.actor}</bdi>{' '}
              {format.dateTime(new Date(row.created_at), { dateStyle: 'short', timeStyle: 'short' })}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
