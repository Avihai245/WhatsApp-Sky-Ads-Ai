import { getFormatter, getTranslations } from 'next-intl/server';
import { cn } from '@/lib/utils';

export interface TicketMessage {
  id: string;
  from_us: boolean;
  body: string;
  created_at: string;
}

/** A question and its answers, oldest first. */
export async function TicketMessages({ messages }: { messages: TicketMessage[] }) {
  const t = await getTranslations('Support');
  const format = await getFormatter();
  return (
    <ol className="flex flex-col gap-3">
      {[...messages]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((m) => (
          <li
            key={m.id}
            className={cn(
              'max-w-[85%] rounded-2xl px-4 py-3',
              m.from_us ? 'self-start bg-sky-soft' : 'self-end bg-secondary',
            )}
          >
            <p dir="auto" className="break-words whitespace-pre-wrap">
              {m.body}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {m.from_us ? 'Sky CRM' : t('customer')}{' '}
              {format.dateTime(new Date(m.created_at), { dateStyle: 'short', timeStyle: 'short' })}
            </p>
          </li>
        ))}
    </ol>
  );
}
