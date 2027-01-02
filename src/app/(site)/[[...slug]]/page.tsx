import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LOCALES } from '@/i18n/locales';
import { findPage, type SitePage } from '@/site/find-page';
import { HomePage } from '@/site/home';
import { ArticlePage, FeaturesPage, LegalPage, ListPage, PricingPage, SecurityPage } from '@/site/pages';
import { siteOrigin, sitePath } from '@/site/paths';
import { SiteFrame } from '@/site/shell';
import { structuredData } from '@/site/structured-data';

// The whole website, in both languages (src/site). What a visitor sees here
// depends only on the address, so it can be cached for everyone.

interface Props {
  params: Promise<{ slug?: string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).slug);
  if (!page) return {};
  const { locale, path, title, description } = page;
  const origin = siteOrigin();
  const url = origin + sitePath(locale, path);
  return {
    metadataBase: new URL(origin),
    title: { absolute: title },
    description,
    // A test address must not compete with the real one.
    robots: origin.endsWith('.amplifyapp.com') ? { index: false } : { index: true, follow: true },
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(LOCALES.map((each) => [each, origin + sitePath(each, path)])),
        'x-default': origin + sitePath('en', path),
      },
    },
    openGraph: {
      type: page.kind === 'article' ? 'article' : 'website',
      siteName: 'Sky CRM',
      title,
      description,
      url,
      locale: locale === 'he' ? 'he_IL' : 'en_US',
      images: [{ url: `/site/og-${locale}.png`, width: 1200, height: 630, alt: 'Sky CRM' }],
    },
    twitter: { card: 'summary_large_image' },
  };
}

function Body({ page }: { page: SitePage }) {
  const { locale } = page;
  switch (page.kind) {
    case 'home':
      return <HomePage locale={locale} />;
    case 'features':
      return <FeaturesPage locale={locale} />;
    case 'pricing':
      return <PricingPage locale={locale} />;
    case 'security':
      return <SecurityPage locale={locale} />;
    case 'list':
      return <ListPage locale={locale} list={page.list} />;
    case 'article':
      return <ArticlePage locale={locale} list={page.list} article={page.article} />;
    case 'legal':
      return <LegalPage locale={locale} doc={page.doc} />;
  }
}

export default async function Page({ params }: Props) {
  const page = findPage((await params).slug);
  if (!page) notFound();
  return (
    <SiteFrame locale={page.locale} page={page.path} night={page.kind === 'home'}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': structuredData(page) }).replaceAll('<', '\\u003c'),
        }}
      />
      <Body page={page} />
    </SiteFrame>
  );
}
