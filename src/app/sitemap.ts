import type { MetadataRoute } from 'next';
import { LOCALES } from '@/i18n/locales';
import { allPages } from '@/site/find-page';
import { siteOrigin, sitePath } from '@/site/paths';

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return allPages().flatMap(({ path, updated }) => {
    const languages = Object.fromEntries(LOCALES.map((each) => [each, origin + sitePath(each, path)]));
    return LOCALES.map((locale) => ({ url: languages[locale], lastModified: updated, alternates: { languages } }));
  });
}
