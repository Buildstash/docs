import { source } from './source';
import {
  SITE_DESCRIPTION,
  SITE_NAME as SITE_TITLE,
  SITE_URL,
  absoluteUrl,
  hasFullGitHistory,
  pageDescription,
  pageLastModified,
  pageTitle,
} from './seo';

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatDate(date: Date): string {
  return date.toUTCString();
}

export function getRSS(): string {
  const now = new Date();
  if (!hasFullGitHistory()) {
    console.warn('rss: no full git history, so feed items have no pubDate');
  }

  // Each page's last git commit date (from the lastModified plugin in
  // source.config.ts). Pages not committed yet have none.
  const pages = source.getPages().map((page) => ({ page, date: pageLastModified(page) }));

  // Most recently changed first, then pages without a date; ties by URL.
  pages.sort(
    (a, b) =>
      (b.date?.getTime() ?? -Infinity) - (a.date?.getTime() ?? -Infinity) ||
      a.page.url.localeCompare(b.page.url),
  );

  const items = pages
    .map(({ page, date }) => {
      const title = pageTitle(page);
      const description = pageDescription(page) ?? '';
      const url = absoluteUrl(page.url);
      const pubDate = date ? `\n      <pubDate>${formatDate(date)}</pubDate>` : '';

      return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${escapeXml(url)}</link>
      <description>${escapeXml(description)}</description>${pubDate}
      <guid isPermaLink="true">${escapeXml(url)}</guid>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${SITE_URL}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en-us</language>
    <lastBuildDate>${formatDate(pages[0]?.date ?? now)}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;
}

