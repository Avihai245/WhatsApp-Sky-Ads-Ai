'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { BarChart } from '@/components/tremor/bar-chart';

export function DaysChart({ days }: { days: { day: string; messages: number }[] }) {
  const t = useTranslations('Admin.overview');
  const format = useFormatter();
  const label = t('messages');
  return (
    <BarChart
      className="h-56"
      data={days.map((d) => ({
        label: format.dateTime(new Date(d.day), { day: 'numeric', month: 'short' }),
        [label]: d.messages,
      }))}
      index="label"
      categories={[label]}
      colors={['sky']}
      yAxisWidth={40}
      showLegend={false}
      allowDecimals={false}
      valueFormatter={(v) => format.number(v)}
    />
  );
}
