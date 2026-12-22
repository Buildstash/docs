import { execFileSync } from 'node:child_process';
import { source } from './source';

const SITE_URL = 'https://docs.buildstash.com';
const SITE_TITLE = 'Buildstash Docs';
const SITE_DESCRIPTION = 'Buildstash platform documentation, API reference, and integration guides';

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

// In a shallow clone every file looks last changed in the one commit present,
// so git dates would all be the same and wrong. Leave pubDate out instead.
function hasFullGitHistory(): boolean {
  try {
    return (
      execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() ===
      'false'
    );
  } catch {
    return false;
  }
}

export function getRSS(): string {
  const now = new Date();
  const useGitDates = hasFullGitHistory();
  if (!useGitDates) {
    console.warn('rss: no full git history, so feed items have no pubDate');
  }

  // Each page's last git commit date (from the lastModified plugin in
  // source.config.ts). Pages not committed yet have none.
  const pages = source.getPages().map((page) => {
    // The combined source in lib/source.tsx doesn't carry this field's type
    const { lastModified } = page.data as { lastModified?: Date | string };
    const date = useGitDates ? lastModified : undefined;
    return { page, date: date ? new Date(date) : undefined };
  });

  // Most recently changed first, then pages without a date; ties by URL.
  pages.sort(
    (a, b) =>
      (b.date?.getTime() ?? -Infinity) - (a.date?.getTime() ?? -Infinity) ||
      a.page.url.localeCompare(b.page.url),
  );

  const items = pages
    .map(({ page, date }) => {
      const title = page.data.title || 'Untitled';
      const description = page.data.description || '';
      const url = `${SITE_URL}${page.url}`;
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

