'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const PAGES = [
  ['/admin', 'overview'],
  ['/admin/customers', 'customers'],
  ['/admin/payments', 'payments'],
  ['/admin/studio', 'studio'],
  ['/admin/support', 'support'],
  ['/admin/security', 'security'],
] as const;

export function AdminNav({ waiting }: { waiting: number }) {
  const t = useTranslations('Admin.nav');
  const pathname = usePathname();
  return (
    <nav aria-label={t('label')} className="-mx-4 overflow-x-auto px-4">
      <ul className="flex w-max gap-1">
        {PAGES.map(([href, label]) => {
          const active = href === '/admin' ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
                  active ? 'ink' : 'text-foreground/80 hover:bg-[var(--control)]',
                )}
              >
                {t(label)}
                {label === 'support' && waiting > 0 && (
                  <span className="rounded-full bg-warn-soft px-2 text-xs text-warn tabular-nums">
                    {waiting}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
