import type * as PageTree from 'fumadocs-core/page-tree';
import { apiDocs, guideDocs, integrationsDocs } from '@/lib/source';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl, markdownPath, pageDescription, pageTitle } from '@/lib/seo';

export const dynamic = 'force-static';

type Docs = typeof guideDocs | typeof integrationsDocs | typeof apiDocs;

// Pages in sidebar order, each linking to its markdown version.
function section(heading: string, docs: Docs): string {
  const lines: string[] = [];
  const visit = (nodes: PageTree.Node[]) => {
    for (const node of nodes) {
      if (node.type === 'folder') {
        if (node.index) visit([node.index]);
        visit(node.children);
      } else if (node.type === 'page' && !node.external) {
        const page = docs.getNodePage(node);
        if (!page) continue;
        const description = pageDescription(page);
        lines.push(`- [${pageTitle(page)}](${absoluteUrl(markdownPath(page.url))})${description ? `: ${description}` : ''}`);
      }
    }
  };
  visit(docs.pageTree.children);
  return `## ${heading}\n\n${[...new Set(lines)].join('\n')}`;
}

export function GET() {
  const body = [
    `# ${SITE_NAME}`,
    `> ${SITE_DESCRIPTION}.`,
    `Each link below is the Markdown version of a page. All pages in one file: ${SITE_URL}/llms-full.txt`,
    section('Platform', guideDocs),
    section('Integrations', integrationsDocs),
    section('API reference', apiDocs),
  ].join('\n\n');

  return new Response(`${body}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
