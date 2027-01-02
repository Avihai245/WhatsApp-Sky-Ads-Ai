'use client';

import { useState, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react';
import { Menu, Pause, Play, X } from 'lucide-react';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type AppLocale } from '@/i18n/locales';
import { feesFor, MICROS, usd, type MessageKind } from '@/lib/billing/plans';
import { META_FREE_REPLIES, metaPrice } from '@/lib/billing/meta-prices';
import type { SiteText } from './text/types';

/** A link into the app or to the other language, which then opens in this one. */
export function LocaleLink({ locale, ...props }: ComponentProps<'a'> & { locale: AppLocale }) {
  return (
    <a
      {...props}
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
      }}
    />
  );
}

const never = () => () => {};

/** The page is the same for everybody, so who is signed in is only known here. */
export function SignedIn({ yes, no }: { yes: ReactNode; no: ReactNode }) {
  const signedIn = useSyncExternalStore(
    never,
    () => /(^|; )sb-[^=]*-auth-token/.test(document.cookie),
    () => false,
  );
  return signedIn ? yes : no;
}

/** Hebrew is at the root, so a visitor who does not read it is offered English. */
export function EnglishOffer({ href }: { href: string }) {
  const offer = useSyncExternalStore(
    never,
    () =>
      !document.cookie.includes(`${LOCALE_COOKIE}=`) &&
      !navigator.languages.some((language) => /^(he|iw)\b/i.test(language)),
    () => false,
  );
  if (!offer) return null;
  return (
    <p className="site-offer" lang="en" dir="ltr">
      This page is also in English.{' '}
      <LocaleLink locale="en" href={href}>
        Read in English
      </LocaleLink>
    </p>
  );
}

export function SiteMenu({ open, close, children }: { open: string; close: string; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="site-round"
        aria-expanded={shown}
        aria-label={shown ? close : open}
        onClick={() => setShown(!shown)}
      >
        {shown ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {shown && (
        <div
          className="site-menu"
          onClick={(e) => e.target instanceof HTMLAnchorElement && setShown(false)}
          onKeyDown={(e) => e.key === 'Escape' && setShown(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** Moving pictures need a way to stop them. */
export function Sky({ pause, play, children }: { pause: string; play: string; children: ReactNode }) {
  const [still, setStill] = useState(false);
  return (
    <section className="sky" data-still={still || undefined}>
      {children}
      <button type="button" className="sky-pause" aria-label={still ? play : pause} onClick={() => setStill(!still)}>
        {still ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </section>
  );
}

const KINDS: MessageKind[] = ['marketing', 'utility', 'reply'];

/** What a month of messages costs, at our fee and at Meta's price in a country. */
export function PriceCalculator({ t }: { t: SiteText['pricing']['calculator'] }) {
  const [counts, setCounts] = useState<Record<string, number>>({ marketing: 500, utility: 200, reply: 800 });
  const [country, setCountry] = useState(t.countries[0][0]);
  const ours = KINDS.reduce((sum, kind) => sum + feesFor(kind, counts[kind]), 0);
  const charged: Record<string, number> = { ...counts, reply: Math.max(0, counts.reply - META_FREE_REPLIES) };
  const meta = KINDS.reduce((sum, kind) => sum + charged[kind] * metaPrice(country, kind), 0) * MICROS;
  return (
    <div className="glass calculator">
      <div className="grid content-start gap-4">
        {KINDS.map((kind) => (
          <label key={kind} className="calc-row">
            <span>{t.kinds[kind]}</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              value={counts[kind]}
              onChange={(e) =>
                setCounts({ ...counts, [kind]: Math.min(1e6, Math.max(0, Math.trunc(Number(e.target.value) || 0))) })
              }
            />
          </label>
        ))}
        <label className="calc-row">
          <span>{t.country}</span>
          <select value={country} onChange={(e) => setCountry(e.target.value)}>
            {t.countries.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <dl aria-live="polite">
        <div>
          <dt>{t.ours}</dt>
          <dd dir="ltr">{usd(ours)}</dd>
        </div>
        <div>
          <dt>{t.meta}</dt>
          <dd dir="ltr">{usd(meta)}</dd>
        </div>
        <div className="calc-total">
          <dt>{t.total}</dt>
          <dd dir="ltr">{usd(ours + meta)}</dd>
        </div>
      </dl>
    </div>
  );
}
