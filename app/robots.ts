import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-static';

// Everything may be crawled, AI crawlers included. The pages.dev copies are
// kept out of search results by an X-Robots-Tag header instead (public/_headers),
// because crawlers have to be allowed to fetch a page to see its noindex.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
