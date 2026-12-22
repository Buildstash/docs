// Runs after `next build` (static export to out/).
//
// 1. Moves the per-page markdown exported at out/llms.mdx/<page>.mdx to
//    out/<page>.mdx, so /guide/foo.mdx is a plain static file (replaces the old
//    Next rewrite `/:path*.mdx -> /llms.mdx/:path*`).
// 2. Checks the output fits Cloudflare's static asset limits.
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';

const OUT = 'out';
const MAX_FILES = 20_000; // Cloudflare Pages Free plan: files per site
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB per file

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

// 1. Move markdown files into place
const mdxDir = join(OUT, 'llms.mdx');
let moved = 0;
for await (const file of walk(mdxDir)) {
  const target = join(OUT, relative(mdxDir, file));
  await mkdir(dirname(target), { recursive: true });
  await rename(file, target);
  moved++;
}
await rm(mdxDir, { recursive: true });
console.log(`postbuild: moved ${moved} markdown files from out/llms.mdx/`);

// 2. Check Cloudflare limits
const ignored = new Set(['_headers', '_redirects', '.assetsignore']);
let count = 0;
let largest = { path: '', size: 0 };
const tooBig = [];
for await (const file of walk(OUT)) {
  if (ignored.has(relative(OUT, file))) continue;
  count++;
  const { size } = await stat(file);
  if (size > largest.size) largest = { path: file, size };
  if (size > MAX_FILE_BYTES)
    tooBig.push(`${file} (${(size / 1024 / 1024).toFixed(1)} MiB)`);
}

console.log(
  `postbuild: ${count} files (limit ${MAX_FILES}); largest ${largest.path} ` +
    `(${(largest.size / 1024 / 1024).toFixed(2)} MiB, limit 25 MiB)`,
);

if (count > MAX_FILES || tooBig.length > 0) {
  if (count > MAX_FILES)
    console.error(`postbuild: too many files: ${count} > ${MAX_FILES}`);
  for (const f of tooBig) console.error(`postbuild: file over 25 MiB: ${f}`);
  process.exit(1);
}
