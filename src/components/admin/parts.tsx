import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { BillingState } from '@/lib/billing/plans';
import { cn } from '@/lib/utils';

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="glass flex flex-col gap-1 rounded-[22px] p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
      {note && <dd className="text-sm text-muted-foreground">{note}</dd>}
    </div>
  );
}

export function Panel({
  title,
  text,
  children,
  className,
}: {
  title: ReactNode;
  text?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {text && <CardDescription>{text}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const STATE_LOOK: Record<BillingState, string> = {
  trial: 'bg-sky-soft text-sky-text',
  active: 'bg-ok-soft text-ok',
  grace: 'bg-warn-soft text-warn',
  locked: 'bg-secondary text-secondary-foreground',
  suspended: 'bg-bad-soft text-bad',
};

export function StateBadge({ state, children }: { state: BillingState; children: ReactNode }) {
  return <Badge className={cn(STATE_LOOK[state])}>{children}</Badge>;
}

/** Name and value rows. */
export function Facts({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="flex flex-col divide-y divide-border">
      {rows.map(([label, value], i) => (
        <div key={i} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 text-end font-medium break-words tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
