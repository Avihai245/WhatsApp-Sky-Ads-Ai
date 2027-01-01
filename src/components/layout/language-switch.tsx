'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Languages } from 'lucide-react';
import { LOCALES, LOCALE_NAMES } from '@/i18n/locales';
import { setLocale } from '@/i18n/set-locale';
import { cn } from '@/lib/utils';

/** With two languages, one button that offers the other one by its own name. */
export function LanguageSwitch({ className }: { className?: string }) {
  const t = useTranslations('LanguageSwitch');
  const current = useLocale();
  const [pending, startTransition] = useTransition();
  const next = LOCALES.find((l) => l !== current)!;

  return (
    <button
      type="button"
      lang={next}
      disabled={pending}
      aria-label={`${t('switchTo')} ${LOCALE_NAMES[next]}`}
      onClick={() =>
        startTransition(async () => {
          await setLocale(next);
          // A full load: text made outside React and the page's direction
          // both change, and nothing may keep the old language.
          window.location.reload();
        })
      }
      className={cn(
        'flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-[var(--control)] hover:text-foreground disabled:opacity-50',
        className,
      )}
    >
      <Languages className="size-4" aria-hidden />
      {LOCALE_NAMES[next]}
    </button>
  );
}
