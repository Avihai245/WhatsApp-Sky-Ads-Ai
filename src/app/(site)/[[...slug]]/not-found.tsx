import { getLocale } from 'next-intl/server';
import { isLocale } from '@/i18n/locales';
import { sitePath } from '@/site/paths';
import { SiteFrame } from '@/site/shell';
import { SITE_TEXT } from '@/site/text';

export default async function NotFound() {
  const wanted = await getLocale();
  const locale = isLocale(wanted) ? wanted : 'en';
  const t = SITE_TEXT[locale].notFound;
  return (
    <SiteFrame locale={locale} page="">
      <div className="site-wrap site-title">
        <h1>{t.title}</h1>
        <p>{t.text}</p>
        <p>
          <a href={sitePath(locale)} className="site-btn is-blue">
            {t.home}
          </a>
        </p>
      </div>
    </SiteFrame>
  );
}
