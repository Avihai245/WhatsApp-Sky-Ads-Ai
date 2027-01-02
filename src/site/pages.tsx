import { Check } from 'lucide-react';
import type { AppLocale } from '@/i18n/locales';
import { MARKETING_VOLUME, MESSAGE_FEES, MESSAGE_KINDS, usd } from '@/lib/billing/plans';
import { PriceCalculator } from './client';
import type { Article } from './content/types';
import { ARTICLES, GUIDES } from './content';
import { LEGAL_UPDATED, legalText } from './content/legal';
import { End } from './home';
import { headings, Markdown } from './markdown';
import { PlanCards, Questions } from './parts';
import { LEGAL_DOCS, sitePath, type LegalDoc } from './paths';
import { Shot } from './shots';
import { SITE_TEXT } from './text';

const day = (locale: AppLocale, date: string) =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));

function Title({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="site-wrap site-title">
      <h1>{title}</h1>
      <p>{sub}</p>
    </div>
  );
}

/** The article that goes deeper into a feature. */
const READ_MORE: Record<string, string> = {
  inbox: 'one-number-many-agents',
  contacts: 'whatsapp-crm-guide',
  broadcasts: 'whatsapp-broadcast-without-blocking',
  ai: 'whatsapp-bot-for-business',
};

export function FeaturesPage({ locale }: { locale: AppLocale }) {
  const { features } = SITE_TEXT[locale];
  return (
    <>
      <Title title={features.title} sub={features.sub} />
      <div className="site-wrap">
        {features.groups.map((group) => (
          <section key={group.id} id={group.id} className="feature">
            <div>
              <h2>{group.title}</h2>
              <p>{group.text}</p>
              {READ_MORE[group.id] && (
                <p className="feature-more">
                  <a href={sitePath(locale, `blog/${READ_MORE[group.id]}`)}>
                    {ARTICLES.find(({ slug }) => slug === READ_MORE[group.id])!.text[locale].title}
                  </a>
                </p>
              )}
            </div>
            <ul>
              {group.items.map((item) => (
                <li key={item}>
                  <Check aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <End locale={locale} />
    </>
  );
}

export function PricingPage({ locale }: { locale: AppLocale }) {
  const { pricing } = SITE_TEXT[locale];
  const { fees, calculator } = pricing;
  return (
    <>
      <Title title={pricing.title} sub={pricing.sub} />
      <div className="site-wrap">
        <PlanCards locale={locale} heading="h2" />
        <p className="site-small">{pricing.trial}</p>
      </div>
      <section className="site-wrap site-part pair is-even">
        <div>
          <h2 className="site-h2">{fees.title}</h2>
          <p className="site-lead">{fees.text}</p>
          <p className="site-small">{fees.meta}</p>
        </div>
        <table className="fees">
          <thead>
            <tr>
              <th scope="col">{fees.message}</th>
              <th scope="col">{fees.ours}</th>
            </tr>
          </thead>
          <tbody>
            {MESSAGE_KINDS.map((kind) => (
              <tr key={kind}>
                <td>{fees.kinds[kind]}</td>
                <td>
                  <bdi dir="ltr">{usd(MESSAGE_FEES[kind])}</bdi>
                </td>
              </tr>
            )).toSpliced(1, 0,
              <tr key="volume">
                <td>{fees.volume(MARKETING_VOLUME.above)}</td>
                <td>
                  <bdi dir="ltr">{usd(MARKETING_VOLUME.micros)}</bdi>
                </td>
              </tr>,
            )}
            <tr>
              <td>{fees.inbound}</td>
              <td>{fees.free}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="site-wrap site-part">
        <h2 className="site-h2">{calculator.title}</h2>
        <p className="site-lead">{calculator.text}</p>
        <PriceCalculator t={calculator} />
        <p className="site-small">{calculator.note}</p>
      </section>
      <Questions title={pricing.faq.title} items={pricing.faq.items} />
      <End locale={locale} />
    </>
  );
}

export function SecurityPage({ locale }: { locale: AppLocale }) {
  const { security } = SITE_TEXT[locale];
  return (
    <>
      <Title title={security.title} sub={security.sub} />
      <div className="site-wrap guards">
        {security.groups.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="site-wrap site-small">{security.report}</p>
      <End locale={locale} />
    </>
  );
}

export function ListPage({ locale, list }: { locale: AppLocale; list: 'guides' | 'blog' }) {
  const t = SITE_TEXT[locale][list];
  const articles = list === 'guides' ? GUIDES : ARTICLES;
  return (
    <>
      <Title title={t.title} sub={t.sub} />
      <ol className={`site-wrap articles ${list === 'guides' ? 'is-numbered' : ''}`}>
        {articles.map(({ slug, text, updated }) => (
          <li key={slug}>
            <a href={sitePath(locale, `${list}/${slug}`)}>
              <h2>{text[locale].title}</h2>
              <p>{text[locale].description}</p>
              {list === 'blog' && <time dateTime={updated}>{day(locale, updated)}</time>}
            </a>
          </li>
        ))}
      </ol>
      <End locale={locale} />
    </>
  );
}

export function ArticlePage({ locale, list, article }: { locale: AppLocale; list: 'guides' | 'blog'; article: Article }) {
  const t = SITE_TEXT[locale];
  const { title, description, body } = article.text[locale];
  const all = list === 'guides' ? GUIDES : ARTICLES;
  const at = all.indexOf(article);
  const next = [...all.slice(at + 1), ...all.slice(0, at)].slice(0, 3);
  return (
    <>
      <Document
        locale={locale}
        title={title}
        lead={description}
        updated={article.updated}
        body={body}
        sources={article.sources}
        cover={article.cover}
        by={list === 'blog'}
      />
      <nav className="site-wrap next" aria-label={t.article.next}>
        <h2>{t.article.next}</h2>
        <ul>
          {next.map(({ slug, text }) => (
            <li key={slug}>
              <a href={sitePath(locale, `${list}/${slug}`)}>{text[locale].title}</a>
            </li>
          ))}
          <li>
            <a href={sitePath(locale, list)}>{list === 'guides' ? t.article.allGuides : t.article.all}</a>
          </li>
        </ul>
      </nav>
    </>
  );
}

export function LegalPage({ locale, doc }: { locale: AppLocale; doc: LegalDoc }) {
  const t = SITE_TEXT[locale];
  const { title, short, body } = legalText(locale, doc);
  return (
    <>
      <Document
        locale={locale}
        title={title}
        lead={short}
        note={t.legal.original ?? undefined}
        updated={LEGAL_UPDATED}
        body={body}
      />
      <nav className="site-wrap next" aria-label={t.legal.others}>
        <h2>{t.legal.others}</h2>
        <ul>
          {LEGAL_DOCS.filter((each) => each !== doc).map((each) => (
            <li key={each}>
              <a href={sitePath(locale, each)}>{legalText(locale, each).title}</a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function Document({
  locale,
  title,
  lead,
  note,
  updated,
  body,
  sources,
  cover,
  by = false,
}: {
  locale: AppLocale;
  title: string;
  lead: string;
  note?: string;
  updated: string;
  body: string;
  sources?: [string, string][];
  cover?: Article['cover'];
  by?: boolean;
}) {
  const { article, home } = SITE_TEXT[locale];
  const parts = headings(body);
  return (
    <div className="site-wrap document">
      <header>
        <h1>{title}</h1>
        <p className="document-lead">{lead}</p>
        <p className="site-small">
          {by && `${article.by} · `}
          {article.updated}
          <time dateTime={updated}>{day(locale, updated)}</time>
          {note && ` · ${note}`}
        </p>
      </header>
      {parts.length > 3 && (
        <nav aria-label={article.contents} className="document-parts">
          <h2>{article.contents}</h2>
          <ul>
            {parts.map(({ id, text }) => (
              <li key={id}>
                <a href={`#${id}`}>{text}</a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <article className="article">
        {cover && (
          <Shot
            name={cover}
            locale={locale}
            alt={home[cover].alt}
            sizes="(min-width: 1024px) 760px, calc(100vw - 40px)"
            className="shot article-cover"
            first
          />
        )}
        <Markdown source={body} />
        {sources && (
          <>
            <h2>{article.sources}</h2>
            <ul>
              {sources.map(([name, url]) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener">
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </article>
    </div>
  );
}
