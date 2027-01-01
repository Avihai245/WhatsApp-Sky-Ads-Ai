'use client';

import type { ReactNode } from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';

/** Menus, sliders and tabs need the direction in code, not only in CSS. */
export function AppDirection({
  direction,
  children,
}: {
  direction: 'rtl' | 'ltr';
  children: ReactNode;
}) {
  return <DirectionProvider direction={direction}>{children}</DirectionProvider>;
}
