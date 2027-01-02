/** Text in a colour that people picked themselves, still readable in both themes. */
export const readable = (color: string): string =>
  `color-mix(in oklab, ${color} 45%, var(--foreground))`;
