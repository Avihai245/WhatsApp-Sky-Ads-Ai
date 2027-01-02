import { Bot, Check, MessageSquare, Radio, Workflow } from 'lucide-react';
import type { AppLocale } from '@/i18n/locales';
import { LocaleLink, Sky } from './client';
import { PlanCards, Questions } from './parts';
import { sitePath } from './paths';
import { Shot } from './shots';
import cloudSmall from './sky/cloud-small.webp';
import cloud from './sky/cloud.webp';
import { SITE_TEXT } from './text';

const CHIPS = [MessageSquare, Radio, Bot, Workflow];

export function HomePage({ locale }: { locale: AppLocale }) {
  const t = SITE_TEXT[locale];
  const { home } = t;
  return (
    <>
      <Sky pause={home.pause} play={home.play}>
        <div className="site-wrap sky-text">
          <p className="sky-kind">
            <i />
            {home.kind}
          </p>
          <h1>{home.title}</h1>
          <p className="sky-sub">{home.sub}</p>
          <div className="sky-start">
            <LocaleLink locale={locale} href="/signup" className="site-btn is-blue">
              {t.nav.start}
            </LocaleLink>
            <a href="#inbox" className="site-btn is-clear">
              {home.see}
            </a>
          </div>
          <p className="sky-note">{home.note}</p>
        </div>
        <div className="sky-scene" aria-hidden="true">
          <div className="sky-sea sky-back">
            <i />
          </div>
          <div className="sky-float">
            {/* eslint-disable-next-line @next/next/no-img-element -- small files in two sizes, no image server needed */}
            <img
              src={cloud.src}
              srcSet={`${cloudSmall.src} ${cloudSmall.width}w, ${cloud.src} ${cloud.width}w`}
              sizes="(min-width: 640px) 620px, 360px"
              width={cloud.width}
              height={cloud.height}
              fetchPriority="high"
              alt=""
              className="sky-cloud"
            />
            <div className="sky-chat">
              <p>{home.chat.in1}</p>
              <p className="is-me">{home.chat.out1}</p>
              <p>{home.chat.in2}</p>
              <span>
                <Check className="size-4" />
                {home.chat.done}
              </span>
            </div>
          </div>
          <div className="sky-sea sky-front">
            <i />
          </div>
          <ul className="sky-chips">
            {home.chips.map((chip, i) => {
              const Icon = CHIPS[i];
              return (
                <li key={chip}>
                  <Icon className="size-5" />
                  {chip}
                </li>
              );
            })}
          </ul>
        </div>
      </Sky>

      <section className="site-wrap site-part">
        <h2 className="site-h2">{home.change.title}</h2>
        <p className="site-lead">{home.change.text}</p>
        <table className="change">
          <thead>
            <tr>
              <th scope="col">{home.change.today}</th>
              <th scope="col">{home.change.ours}</th>
            </tr>
          </thead>
          <tbody>
            {home.change.rows.map(([before, after]) => (
              <tr key={before}>
                <td>{before}</td>
                <td>
                  <Check aria-hidden />
                  {after}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="inbox" className="site-wrap site-part">
        <h2 className="site-h2">{home.inbox.title}</h2>
        <p className="site-lead">{home.inbox.text}</p>
        <Shot name="inbox" locale={locale} alt={home.inbox.alt} sizes="(min-width: 1320px) 1240px, calc(100vw - 40px)" className="shot is-wide" />
        <dl className="points">
          {home.inbox.points.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="site-wrap site-part pair">
        <div>
          <h2 className="site-h2">{home.sales.title}</h2>
          <p className="site-lead">{home.sales.text}</p>
        </div>
        <Shot name="sales" locale={locale} alt={home.sales.alt} sizes="(min-width: 1024px) 700px, calc(100vw - 40px)" className="shot" />
      </section>

      <section className="site-wrap site-part pair is-turned">
        <div>
          <h2 className="site-h2">{home.broadcast.title}</h2>
          <p className="site-lead">{home.broadcast.text}</p>
        </div>
        <Shot name="broadcast" locale={locale} alt={home.broadcast.alt} sizes="(min-width: 1024px) 700px, calc(100vw - 40px)" className="shot" />
      </section>

      <section className="night">
        <div className="site-wrap pair">
          <div>
            <h2 className="site-h2">{home.auto.title}</h2>
            <p className="site-lead">{home.auto.text}</p>
          </div>
          <ol className="chain">
            {home.auto.steps.map((step, i) => (
              <li key={step}>
                {i < 2 && <b>{i === 0 ? home.auto.when : home.auto.then}</b>}
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="site-wrap site-part">
        <h2 className="site-h2">{home.start.title}</h2>
        <ol className="steps">
          {home.start.steps.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="site-wrap site-part">
        <h2 className="site-h2">{home.price.title}</h2>
        <p className="site-lead">{home.price.text}</p>
        <PlanCards locale={locale} />
        <p className="mt-6">
          <a href={sitePath(locale, 'pricing')} className="site-more">
            {home.price.more}
          </a>
        </p>
      </section>

      <section className="site-wrap site-part">
        <h2 className="site-h2">{home.trust.title}</h2>
        <dl className="points">
          {home.trust.points.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6">
          <a href={sitePath(locale, 'security')} className="site-more">
            {home.trust.more}
          </a>
        </p>
      </section>

      <Questions title={home.faq.title} items={home.faq.items} />
      <End locale={locale} />
    </>
  );
}

export function End({ locale }: { locale: AppLocale }) {
  const t = SITE_TEXT[locale];
  return (
    <section className="end">
      <div className="site-wrap">
        <h2 className="site-h2">{t.home.end.title}</h2>
        <p>{t.home.end.text}</p>
        <LocaleLink locale={locale} href="/signup" className="site-btn is-blue">
          {t.nav.start}
        </LocaleLink>
      </div>
    </section>
  );
}
