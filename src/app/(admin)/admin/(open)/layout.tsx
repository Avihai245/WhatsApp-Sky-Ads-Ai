import type { ReactNode } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { AdminNav } from '@/components/admin/admin-nav';
import { Brand } from '@/components/brand';
import { LanguageSwitch } from '@/components/layout/language-switch';
import { ModeToggle } from '@/components/layout/mode-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { requireAdmin } from '@/lib/admin/session';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { lock } from '../actions';

export default async function OpenAdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const t = await getTranslations('Admin.nav');
  const { count } = await supabaseAdmin()
    .from('support_tickets')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'waiting');
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-5 px-4 pb-16">
      <header className="flex flex-col gap-2 pt-3">
        <div className="flex h-14 items-center gap-1">
          <Link href="/dashboard" className="me-2 rounded-xl">
            <Brand />
          </Link>
          <Badge variant="secondary" className="me-auto">
            {t('badge')}
          </Badge>
          <LanguageSwitch className="max-sm:hidden" />
          <ModeToggle />
          <form action={lock}>
            <Button type="submit" variant="outline">
              <Lock aria-hidden />
              {t('lock')}
            </Button>
          </form>
        </div>
        <AdminNav waiting={count ?? 0} />
      </header>
      <main className="flex flex-col gap-5">{children}</main>
    </div>
  );
}
