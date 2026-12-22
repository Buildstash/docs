import { source } from '@/lib/source';
import { createFromSource } from 'fumadocs-core/search/server';

// Static search: the index is exported at build time to /api/search.json and
// searched in the browser (see components/static-search-dialog.tsx).
export const dynamic = 'force-static';

export const { staticGET: GET } = createFromSource(source, {
  // https://docs.orama.com/docs/orama-js/supported-languages
  language: 'english',
});
