import { Check, ChevronDown } from 'lucide-react';
import type { AppLocale } from '@/i18n/locales';
import { PLAN_IDS, PLANS } from '@/lib/billing/plans';
import { cn } from '@/lib/utils';
import { LocaleLink } from './client';
import { SITE_TEXT } from './text';

const NAMES = { starter: 'Starter', pro: 'Pro', business: 'Business' } as const;

export function PlanCards({ locale, heading: Name = 'h3' }: { locale: AppLocale; heading?: 'h2' | 'h3' }) {
  const { pricing } = SITE_TEXT[locale];
  return (
    <div className="plans">
      {PLAN_IDS.map((id) => {
        const plan = PLANS[id];
        const lines = [
          pricing.members(plan.members),
          pricing.contacts(plan.contacts),
          pricing.automations(plan.automations),
          ...(plan.flows ? [pricing.flows] : []),
          ...(plan.ai ? [pricing.ai] : []),
          ...(plan.api ? [pricing.api] : []),
        ];
        return (
          <article key={id} className={cn('glass plan', id === 'pro' && 'is-main')}>
            <div className="plan-name">
              <Name dir="ltr">{NAMES[id]}</Name>
              {id === 'pro' && <span>{pricing.popular}</span>}
            </div>
            <p>{pricing.for[id]}</p>
            <p className="plan-price">
              <b dir="ltr">${(plan.cents / 100).toFixed(2)}</b> {pricing.perMonth}
            </p>
            <ul>
              {lines.map((line) => (
                <li key={line}>
                  <Check aria-hidden />
                  {line}
                </li>
              ))}
            </ul>
            <LocaleLink locale={locale} href="/signup" className={cn('site-btn', id === 'pro' ? 'is-blue' : 'is-quiet')}>
              {pricing.choose}
            </LocaleLink>
          </article>
        );
      })}
    </div>
  );
}

export function Questions({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <section className="site-wrap site-part questions">
      <h2 className="site-h2">{title}</h2>
      <div>
        {items.map(([question, answer]) => (
          <details key={question}>
            <summary>
              {question}
              <ChevronDown aria-hidden />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
