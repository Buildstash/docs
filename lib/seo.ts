import { execFileSync } from 'node:child_process';
import type { Metadata } from 'next';

export const SITE_URL = 'https://docs.buildstash.com';
export const SITE_NAME = 'Buildstash Docs';
export const SITE_DESCRIPTION = 'Buildstash platform documentation, API reference, and integration guides';

/** The page fields used here. The combined source loses some of their types. */
interface SeoPageData {
  title?: string;
  description?: string;
  /** Optional frontmatter: a browser and search title that differs from the page heading. */
  metaTitle?: string;
  /** Last git commit date, from the lastModified plugin in source.config.ts. */
  lastModified?: Date | string;
  /** Generated API endpoint pages keep their OpenAPI description here, for search. */
  _openapi?: { structuredData?: { contents?: { content?: string }[] } };
}

export interface SeoPage {
  url: string;
  data: object;
}

function pageData(page: SeoPage): SeoPageData {
  return page.data as SeoPageData;
}

export function absoluteUrl(path: string): string {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

/** Where postbuild puts each page's markdown version. */
export function markdownPath(url: string): string {
  return url === '/' ? '/index.mdx' : `${url}.mdx`;
}

let fullGitHistory: boolean | undefined;

/**
 * In a shallow clone every file looks last changed in the one commit present,
 * so git dates would all be the same and wrong. Callers leave dates out then.
 */
export function hasFullGitHistory(): boolean {
  if (fullGitHistory === undefined) {
    try {
      fullGitHistory =
        execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() === 'false';
    } catch {
      fullGitHistory = false;
    }
  }
  return fullGitHistory;
}

/** The page's last git commit date, or undefined if it isn't committed or history is shallow. */
export function pageLastModified(page: SeoPage): Date | undefined {
  if (!hasFullGitHistory()) return undefined;
  const { lastModified } = pageData(page);
  return lastModified ? new Date(lastModified) : undefined;
}

export function pageTitle(page: SeoPage): string {
  return pageData(page).title || 'Untitled';
}

/**
 * The page's description as plain text. Generated API endpoint pages have none
 * in their frontmatter (the generator puts it in the page body instead), so
 * fall back to the OpenAPI description kept in their search data.
 */
export function pageDescription(page: SeoPage): string | undefined {
  const data = pageData(page);
  if (data.description) return data.description;

  const text = data._openapi?.structuredData?.contents?.[0]?.content;
  if (!text) return undefined;
  return text
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The description cut to fit a social card image, at a word boundary. */
export function cardDescription(page: SeoPage, max = 150): string | undefined {
  const text = pageDescription(page);
  if (!text || text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '')}…`;
}

/** Metadata for a docs page: titles, description, canonical URL, social cards and alternate formats. */
export function pageMetadata(page: SeoPage, image: string): Metadata {
  const title = pageData(page).metaTitle ?? pageTitle(page);
  const description = pageDescription(page);
  const modified = pageLastModified(page);

  return {
    title,
    description,
    alternates: {
      canonical: page.url,
      // Replaces the root layout's alternates, so the RSS link is repeated here.
      types: {
        'text/markdown': markdownPath(page.url),
        'application/rss+xml': [{ title: SITE_NAME, url: `${SITE_URL}/rss.xml` }],
      },
    },
    openGraph: {
      type: 'article',
      siteName: SITE_NAME,
      url: page.url,
      title,
      description,
      images: image,
      modifiedTime: modified?.toISOString(),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: image,
    },
  };
}
