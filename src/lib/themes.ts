/**
 * Light or dark. The colours live in src/app/globals.css under
 * `html[data-mode="..."]`; this module carries what the picker and the
 * before-first-paint script in layout.tsx need. Saved per device.
 */
export const MODES = ['light', 'dark'] as const;

export type Mode = (typeof MODES)[number];

export const DEFAULT_MODE: Mode = 'light';

export const MODE_STORAGE_KEY = 'sky-crm.mode';

export function isMode(value: unknown): value is Mode {
  return typeof value === 'string' && (MODES as ReadonlyArray<string>).includes(value);
}
