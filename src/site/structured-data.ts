import { PLANS, PLAN_IDS } from '@/lib/billing/plans';
import { COMPANY } from './content/legal';
import type { SitePage } from './find-page';
import { siteOrigin, sitePath } from './paths';
import { SITE_TEXT } from './text';

// What search engines read about a page (schema.org). It says only what the
// page itself says: no ratings or reviews that nobody gave.

export function structuredData(page: SitePage): object[] {
  const { locale } = page;
  const t = SITE_TEXT[locale];
  const at = (path: string) => siteOrigin() + sitePath(locale, path);
  const organization = {
    '@type': 'Organization',
    '@id': `${siteOrigin()}/#organization`,
    name: COMPANY.name,
    url: siteOrigin(),
    logo: `${siteOrigin()}/apple-icon`,
    email: COMPANY.email,
    address: {
      '@type': 'PostalAddress',
      addressLocality: COMPANY.city,
      addressRegion: COMPANY.region,
      addressCountry: COMPANY.country,
    },
  };
  const faq = (items: [string, string][]) => ({
    '@type': 'FAQPage',
    mainEntity: items.map(([name, text]) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text },
    })),
  });
  const trail = (names: [name: string, path: string][]) => ({
    '@type': 'BreadcrumbList',
    itemListElement: [['Sky CRM', ''] as const, ...names].map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: at(path),
    })),
  });
  switch (page.kind) {
    case 'home':
    case 'pricing':
      return [
        organization,
        {
          '@type': 'SoftwareApplication',
          name: 'Sky CRM',
          description: t.home.metaDescription,
          url: at(''),
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          inLanguage: ['he', 'en'],
          publisher: { '@id': organization['@id'] },
          offers: PLAN_IDS.map((id) => ({
            '@type': 'Offer',
            name: id[0].toUpperCase() + id.slice(1),
            price: (PLANS[id].cents / 100).toFixed(2),
            priceCurrency: 'USD',
            url: at('pricing'),
          })),
        },
        faq(page.kind === 'home' ? t.home.faq.items : t.pricing.faq.items),
      ];
    case 'article':
      return [
        organization,
        {
          '@type': page.list === 'blog' ? 'BlogPosting' : 'TechArticle',
          headline: page.article.text[locale].title,
          description: page.description,
          inLanguage: locale,
          dateModified: page.article.updated,
          datePublished: page.article.updated,
          mainEntityOfPage: at(page.path),
          image: `${siteOrigin()}/site/og-${locale}.png`,
          author: { '@id': organization['@id'] },
          publisher: { '@id': organization['@id'] },
        },
        trail([
          [t.nav[page.list], page.list],
          [page.article.text[locale].title, page.path],
        ]),
      ];
    default:
      return [trail([[page.title.split(' | ')[0], page.path]])];
  }
}
