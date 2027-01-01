import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { LanguageSwitch } from '@/components/layout/language-switch';

/** The page around a sign-in, sign-up or invitation card. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-4">
      <header className="mx-auto flex h-18 w-full max-w-5xl items-center justify-between">
        <Brand />
        <LanguageSwitch />
      </header>
      <main className="flex flex-1 items-center justify-center py-8 pb-24">{children}</main>
    </div>
  );
}
