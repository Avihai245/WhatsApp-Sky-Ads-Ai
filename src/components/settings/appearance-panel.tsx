'use client';

import { useTransition, type ReactNode } from 'react';
import { Check, Languages, Moon, Sun, SunMoon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { useTheme } from '@/hooks/use-theme';
import { LOCALES, LOCALE_NAMES } from '@/i18n/locales';
import { setLocale } from '@/i18n/set-locale';
import { MODES } from '@/lib/themes';
import { cn } from '@/lib/utils';
import { SettingsPanelHead } from './settings-panel-head';

/** Language (saved on the profile) and light or dark (saved on the device). */
export function AppearancePanel() {
  const { mode, setMode } = useTheme();
  const t = useTranslations('Settings.appearance');
  const locale = useLocale();
  const [pending, startTransition] = useTransition();

  return (
    <section className="max-w-3xl">
      <SettingsPanelHead title={t('title')} description={t('description')} />

      <Group icon={<Languages className="size-4" />} title={t('language')}>
        {LOCALES.map((id) => (
          <Choice
            key={id}
            lang={id}
            label={LOCALE_NAMES[id]}
            active={id === locale}
            disabled={pending}
            onPick={() =>
              startTransition(async () => {
                await setLocale(id);
                window.location.reload();
              })
            }
          />
        ))}
      </Group>

      <Group icon={<SunMoon className="size-4" />} title={t('mode')}>
        {MODES.map((id) => (
          <Choice
            key={id}
            icon={id === 'light' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            label={t(`modes.${id}`)}
            active={id === mode}
            onPick={() => setMode(id)}
          />
        ))}
      </Group>
    </section>
  );
}

function Group({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="text-muted-foreground">{icon}</span>
        {title}
      </h3>
      <div role="radiogroup" aria-label={title} className="grid max-w-md grid-cols-2 gap-3">
        {children}
      </div>
    </div>
  );
}

function Choice({
  icon,
  label,
  lang,
  active,
  disabled,
  onPick,
}: {
  icon?: ReactNode;
  label: string;
  lang?: string;
  active: boolean;
  disabled?: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      lang={lang}
      aria-checked={active}
      disabled={disabled}
      onClick={onPick}
      className={cn(
        'control flex min-h-14 items-center gap-3 rounded-2xl px-4 text-start text-sm font-semibold disabled:opacity-60',
        active && 'ring-2 ring-ring',
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {active && <Check className="size-4 text-sky-text" aria-hidden />}
    </button>
  );
}
