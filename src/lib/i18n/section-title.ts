import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getTranslations } from 'next-intl/server';

/**
 * The browser-tab title of a section. The screens are client components,
 * which cannot export metadata, so each section's layout does.
 */
export function sectionTitle(key: string) {
  return async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations();
    return { title: t(key) };
  };
}

export function Section({ children }: { children: ReactNode }) {
  return children;
}
