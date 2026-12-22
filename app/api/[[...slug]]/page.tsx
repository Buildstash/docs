import { getPageImage, apiDocs } from '@/lib/source';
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
import { APIPage } from '@/components/ui/api-page';
import { openapi } from '@/lib/openapi';
import { LLMCopyButton, ViewOptions } from '@/components/page-actions';

export default async function Page(props: PageProps<'/api/[[...slug]]'>) {
  const params = await props.params;
  const page = apiDocs.getPage(params.slug);
  if (!page) notFound();

  const MDX = page.data.body;
  
  // Get last edit time from GitHub (hidden for now, may add back later)
  // const lastEditTime = await getGithubLastEdit({
  //   owner: 'buildstash',
  //   repo: 'docs',
  //   path: `content/api/${page.path}`,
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
        tree={apiDocs.pageTree}
        section={{ name: 'API reference', url: '/api' }}
        image={getPageImage(page).url}
      />
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <div className="relative h-0 pointer-events-none">
        <div className="absolute -top-20 right-0 flex flex-row gap-2 items-center pointer-events-auto max-md:hidden">
          <LLMCopyButton markdownUrl={`${page.url}.mdx`} />
          <ViewOptions
            markdownUrl={`${page.url}.mdx`}
            githubUrl={`https://github.com/buildstash/docs/blob/main/content/api/${page.path}`}
          />
        </div>
      </div>
      <DocsBody>
        <MDX
          components={getMDXComponents({
            a: createRelativeLink(apiDocs, page),
            APIPage: async (props) => (
              <APIPage {...await openapi.preloadOpenAPIPage(page)} {...props} />
            ),
          })}
        />
      </DocsBody>
    </DocsPage>
  );
}

export async function generateStaticParams() {
  return apiDocs.generateParams();
}

export async function generateMetadata(
  props: PageProps<'/api/[[...slug]]'>,
): Promise<Metadata> {
  const params = await props.params;
  const page = apiDocs.getPage(params.slug);
  if (!page) notFound();

  return pageMetadata(page, getPageImage(page).url);
}
