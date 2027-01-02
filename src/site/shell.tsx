import type { ReactNode } from 'react';
import { BrandMark, BrandWord } from '@/components/brand';
import { LOCALES, LOCALE_NAMES, type AppLocale } from '@/i18n/locales';
import { cn } from '@/lib/utils';
import { EnglishOffer, LocaleLink, SignedIn, SiteMenu } from './client';
import { COMPANY, legalText } from './content/legal';
import { LEGAL_DOCS, sitePath } from './paths';
import { SITE_TEXT } from './text';
import './site.css';

const MAIN = ['features', 'pricing', 'security', 'guides', 'blog'] as const;

interface Frame {
  locale: AppLocale;
  /** The page in the other language has the same name. */
  page: string;
}

export function SiteFrame({ locale, page, night, children }: Frame & { night?: boolean; children: ReactNode }) {
  return (
    <div className="site">
      <a href="#content" className="site-skip">
        {SITE_TEXT[locale].nav.skip}
      </a>
      {locale === 'he' && <EnglishOffer href={sitePath('en', page)} />}
      <SiteHeader locale={locale} page={page} night={night} />
      <main id="content">{children}</main>
      <SiteFooter locale={locale} page={page} />
    </div>
  );
}

function SiteHeader({ locale, page, night }: Frame & { night?: boolean }) {
  const { nav } = SITE_TEXT[locale];
  const links = MAIN.map((name) => (
    <a
      key={name}
      href={sitePath(locale, name)}
      aria-current={page.split('/')[0] === name ? 'page' : undefined}
    >
      {nav[name]}
    </a>
  ));
  return (
    <header className={cn('site-head site-wrap', night && 'is-night')}>
      <a href={sitePath(locale)} className="site-brand" aria-label="Sky CRM">
        <BrandMark size={28} />
        <BrandWord className="text-[21px]" />
      </a>
      <nav aria-label={nav.menu} className="site-nav">
        {links}
      </nav>
      <Languages locale={locale} page={page} />
      <SignedIn
        yes={
          <LocaleLink locale={locale} href="/dashboard" className="site-btn is-main is-small">
            {nav.toApp}
          </LocaleLink>
        }
        no={
          <>
            <LocaleLink locale={locale} href="/login" className="site-btn is-quiet is-small">
              {nav.login}
            </LocaleLink>
            <LocaleLink locale={locale} href="/signup" className="site-btn is-main is-small">
              {nav.start}
            </LocaleLink>
          </>
        }
      />
      <SiteMenu open={nav.menu} close={nav.close}>
        <nav aria-label={nav.menu}>{links}</nav>
        <LocaleLink locale={locale} href="/login">
          {nav.login}
        </LocaleLink>
        <Languages locale={locale} page={page} />
      </SiteMenu>
    </header>
  );
}

function Languages({ locale, page, className }: Frame & { className?: string }) {
  return LOCALES.filter((each) => each !== locale).map((each) => (
    <LocaleLink key={each} locale={each} lang={each} href={sitePath(each, page)} className={cn('site-lang', className)}>
      {LOCALE_NAMES[each]}
    </LocaleLink>
  ));
}

function SiteFooter({ locale, page }: Frame) {
  const t = SITE_TEXT[locale];
  const { footer, nav } = t;
  const columns: [string, ReactNode[]][] = [
    [footer.product, (['features', 'pricing', 'security'] as const).map((name) => <a key={name} href={sitePath(locale, name)}>{nav[name]}</a>)],
    [
      footer.learn,
      [
        <a key="guides" href={sitePath(locale, 'guides')}>{nav.guides}</a>,
        <a key="blog" href={sitePath(locale, 'blog')}>{nav.blog}</a>,
      ],
    ],
    [
      footer.account,
      [
        <LocaleLink key="signup" locale={locale} href="/signup">{footer.signUp}</LocaleLink>,
        <LocaleLink key="login" locale={locale} href="/login">{nav.login}</LocaleLink>,
        <a key="mail" href={`mailto:${COMPANY.email}`}>{footer.contact}</a>,
      ],
    ],
    [t.legal.group, LEGAL_DOCS.map((doc) => <a key={doc} href={sitePath(locale, doc)}>{legalText(locale, doc).title}</a>)],
  ];
  return (
    <footer className="site-foot">
      <div className="site-wrap site-foot-grid">
        <div>
          <a href={sitePath(locale)} className="site-brand" aria-label="Sky CRM">
            <BrandMark size={28} />
            <BrandWord className="text-[21px]" />
          </a>
          <p>{footer.about}</p>
        </div>
        {columns.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>
              {links.map((link, i) => (
                <li key={i}>{link}</li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="site-wrap site-foot-end">
        <p>
          <bdi dir="ltr">© {new Date().getFullYear()} {COMPANY.name}</bdi>
        </p>
        <p>{footer.note}</p>
        <Languages locale={locale} page={page} />
      </div>
    </footer>
  );
}
