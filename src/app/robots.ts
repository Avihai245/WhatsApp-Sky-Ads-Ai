import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/site/paths';

// The app's own screens carry "noindex" and need a login; they are left open
// here so that a search engine can read that.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
