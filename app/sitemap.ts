import type { MetadataRoute } from 'next';
import { source } from '@/lib/source';
import { absoluteUrl, pageLastModified } from '@/lib/seo';

export const dynamic = 'force-static';

// Every docs page, with its last git commit date when full history is available.
export default function sitemap(): MetadataRoute.Sitemap {
  return source
    .getPages()
    .map((page) => ({
      url: absoluteUrl(page.url),
      lastModified: pageLastModified(page),
    }))
    .sort((a, b) => a.url.localeCompare(b.url));
}
