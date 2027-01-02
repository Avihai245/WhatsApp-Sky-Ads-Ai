import type { AppLocale } from '@/i18n/locales';
import broadcastEn from './broadcast-en.webp';
import broadcastHe from './broadcast-he.webp';
import inboxEn from './inbox-en.webp';
import inboxHe from './inbox-he.webp';
import salesEn from './sales-en.webp';
import salesHe from './sales-he.webp';
import broadcastEnSmall from './broadcast-en-small.webp';
import broadcastHeSmall from './broadcast-he-small.webp';
import inboxEnSmall from './inbox-en-small.webp';
import inboxHeSmall from './inbox-he-small.webp';
import salesEnSmall from './sales-en-small.webp';
import salesHeSmall from './sales-he-small.webp';

// Pictures of the real product with invented customers, made by
// scripts/site-pictures.mjs.
const SHOTS = {
  inbox: { he: [inboxHe, inboxHeSmall], en: [inboxEn, inboxEnSmall] },
  sales: { he: [salesHe, salesHeSmall], en: [salesEn, salesEnSmall] },
  broadcast: { he: [broadcastHe, broadcastHeSmall], en: [broadcastEn, broadcastEnSmall] },
} as const;

export function Shot({
  name,
  locale,
  alt,
  sizes,
  className,
  first = false,
}: {
  name: keyof typeof SHOTS;
  locale: AppLocale;
  alt: string;
  sizes: string;
  className: string;
  /** Seen without scrolling. */
  first?: boolean;
}) {
  const [full, small] = SHOTS[name][locale];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small files in two sizes, no image server needed
    <img
      src={full.src}
      srcSet={`${small.src} ${small.width}w, ${full.src} ${full.width}w`}
      sizes={sizes}
      width={full.width}
      height={full.height}
      alt={alt}
      loading={first ? 'eager' : 'lazy'}
      fetchPriority={first ? 'high' : undefined}
      decoding="async"
      className={className}
    />
  );
}
