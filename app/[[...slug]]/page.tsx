import { getPageImage, guideDocs } from '@/lib/source';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from '@/components/layout/page';
import { notFound } from 'next/navigation';
import { getMDXComponents } from '@/mdx-components';
import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import { StructuredData } from '@/components/structured-data';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getGithubLastEdit } from 'fumadocs-core/content/github';
import { LLMCopyButton, ViewOptions } from '@/components/page-actions';

export default async function Page(props: PageProps<'/[[...slug]]'>) {
  const params = await props.params;
  const page = guideDocs.getPage(params.slug);
  if (!page) notFound();

  const MDX = page.data.body;
  
  // Get last edit time from GitHub (hidden for now, may add back later)
  // const lastEditTime = await getGithubLastEdit({
  //   owner: 'buildstash',
  //   repo: 'docs',
  //   path: `content/guide/${page.path}`,
  // });

  return (
    <DocsPage 
      toc={page.data.toc} 
      full={page.data.full} 
      tableOfContent={{
        style: 'clerk'
      }}
    >
      <StructuredData
        page={page}
        tree={guideDocs.pageTree}
        image={getPageImage(page).url}
      />
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <div className="relative h-0 pointer-events-none">
        <div className="absolute -top-20 right-0 flex flex-row gap-2 items-center pointer-events-auto max-md:hidden">
          <LLMCopyButton markdownUrl={page.url === '/' ? '/index.mdx' : `${page.url}.mdx`} />
          <ViewOptions
            markdownUrl={page.url === '/' ? '/index.mdx' : `${page.url}.mdx`}
            githubUrl={`https://github.com/buildstash/docs/blob/live/content/guide/${page.path}`}
          />
        </div>
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            // this allows you to link to other pages with relative file paths
            a: createRelativeLink(guideDocs, page),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return guideDocs.generateParams();
}

export async function generateMetadata(
  props: PageProps<'/[[...slug]]'>,
): Promise<Metadata> {
  const params = await props.params;
  const page = guideDocs.getPage(params.slug);
  if (!page) notFound();

  return pageMetadata(page, getPageImage(page).url);
}

