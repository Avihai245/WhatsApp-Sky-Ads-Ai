'use client';

import type { ComponentProps, ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { setBrowserCatalogue } from './catalogues.browser';

type Messages = ComponentProps<typeof NextIntlClientProvider>['messages'];

/**
 * next-intl's provider, which also feeds `getT` (code outside React) in the
 * browser. Set during render, not in an effect, because children call
 * `getT` translators while they render.
 */
export function LocaleProvider({
  locale,
  messages,
  children,
}: {
  locale: string;
  messages: NonNullable<Messages>;
  children: ReactNode;
}) {
  if (typeof window !== 'undefined') {
    setBrowserCatalogue(messages as Record<string, unknown>);
  }
  // The reader's own zone. Every date on screen is loaded after the page is
  // live, so the server's choice never reaches anyone.
  const timeZone =
    typeof window === 'undefined'
      ? 'UTC'
      : Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone={timeZone}>
      {children}
    </NextIntlClientProvider>
  );
}
