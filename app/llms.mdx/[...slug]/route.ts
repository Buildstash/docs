import { getPageLLMText } from '@/lib/source';
import { source, guideDocs } from '@/lib/source';
import { notFound } from 'next/navigation';

// Exported at build time as /llms.mdx/<page path>.mdx, then moved to
// /<page path>.mdx by scripts/postbuild.mjs (the root page is /index.mdx).
export const dynamic = 'force-static';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string[] }> },
) {
  const { slug } = await params;
  const last = slug.at(-1);
  if (!last?.endsWith('.mdx')) notFound();

  const segments = [...slug.slice(0, -1), last.slice(0, -'.mdx'.length)];
  const isRootPage = segments.length === 1 && segments[0] === 'index';

  // Root page lives in guideDocs, not the combined source
  const page = isRootPage ? guideDocs.getPage([]) : source.getPage(segments);
  if (!page) notFound();

  const text = await getPageLLMText(page as any);

  return new Response(text, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
}

export function generateStaticParams() {
  return source.getPages().map((page) => {
    const segments = page.slugs.length > 0 ? [...page.slugs] : ['index'];
    segments[segments.length - 1] += '.mdx';
    return { slug: segments };
  });
}
