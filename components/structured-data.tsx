import { getBreadcrumbItems } from 'fumadocs-core/breadcrumb';
import type * as PageTree from 'fumadocs-core/page-tree';
import {
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  pageDescription,
  pageLastModified,
  pageTitle,
  type SeoPage,
} from '@/lib/seo';

interface Section {
  name: string;
  url: string;
}

/**
 * schema.org data for search engines and AI tools: the page as a TechArticle
 * (title, description, last change) and its place in the docs as breadcrumbs.
 * Hidden from readers.
 */
export function StructuredData({
  page,
  tree,
  section,
  image,
}: {
  page: SeoPage;
  tree: PageTree.Root;
  /** The docs section the page belongs to, if it isn't the guide at the site root. */
  section?: Section;
  image: string;
}) {
  const url = absoluteUrl(page.url);
  const title = pageTitle(page);

  // Breadcrumbs need a URL for every step but the last, so folders without an
  // index page are left out. Names that aren't plain text are left out too.
  const crumbs: Section[] = [{ name: SITE_NAME, url: absoluteUrl('/') }];
  if (section && section.url !== page.url) crumbs.push({ name: section.name, url: absoluteUrl(section.url) });
  for (const item of getBreadcrumbItems(page.url, tree)) {
    if (typeof item.name === 'string' && item.url && item.url !== page.url) {
      crumbs.push({ name: item.name, url: absoluteUrl(item.url) });
    }
  }
  if (page.url !== '/') crumbs.push({ name: title, url });

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'TechArticle',
      '@id': `${url}#article`,
      headline: title,
      description: pageDescription(page),
      url,
      image: new URL(image, SITE_URL).href,
      dateModified: pageLastModified(page)?.toISOString(),
      inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: absoluteUrl('/') },
      publisher: { '@type': 'Organization', name: 'Buildstash', url: 'https://buildstash.com' },
    },
  ];
  if (crumbs.length > 1) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb.name,
        item: crumb.url,
      })),
    });
  }

  // Escape "<" so page text can never close the script tag.
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
