# Moving docs.buildstash.com from Vercel to Cloudflare

The site is now a fully static Next.js export (`out/`), hosted on
**Cloudflare Pages** (`wrangler.jsonc`). There are no Pages Functions, so no
server code runs for any request. Static requests are free and unlimited, so
nothing counts against the 100k/day Workers/Functions quota, and there's no
meter like Vercel's ISR Reads.

These are the steps to go live. Nothing here has been done yet. DNS and the
Vercel project are untouched.

## What changed in the repo

- `next.config.mjs`: `output: 'export'` and `images.unoptimized: true` (there's
  no image optimizer in a static export). The `/:path*.mdx` rewrite is removed.
- `middleware.ts` removed. It served markdown when a request sent
  `Accept: text/markdown`. That needs server code, so it's gone. Agents can
  still fetch `/<page>.mdx` and `/llms-full.txt`.
- `app/api/chat/route.ts` removed. Nothing in the UI used it
  (`AISearchTrigger` in `components/search.tsx` isn't rendered anywhere).
- Search is now static. The Orama index is exported at build time to
  `/api/search.json` (about 3.5 MB, about 380 KB compressed) and searched in
  the browser (`components/static-search-dialog.tsx`, wired up in
  `app/layout.tsx`).
- Page markdown: `app/llms.mdx/[...slug]` exports `<page>.mdx` files, and
  `scripts/postbuild.mjs` moves them to `out/<page>.mdx`, so
  `/get-setup.mdx`, `/api/scopes.mdx` and `/index.mdx` are plain files.
- `public/_headers`: `.mdx` served as `text/markdown`, and an immutable cache
  for `/_next/static/*`. `public/_redirects`: `/llms.mdx/*` 301s to
  `/:splat.mdx`.
- `bun run build` now also runs `scripts/postbuild.mjs`, which fails the build
  if the output goes over Cloudflare's limits. It's currently 2,055 files
  (limit 20,000), and the largest file is 9.8 MiB (limit 25 MiB).
- New scripts: `bun run preview` (`wrangler pages dev` on `out/`) and
  `bun run deploy` (`wrangler pages deploy`, a manual deploy from your machine,
  which you normally won't need).

**In `next dev`, `.mdx` URLs (the Copy Markdown button) now 404**, because the
rewrite is gone. They work in the built site (`bun run build && bun run preview`).

Local wrangler needs **Node ≥ 22.19** (Herd's 24.24 works). The Pages build
doesn't run wrangler, it only installs it.

## 1. Create the Pages project (Git integration)

First push the `cloudflare` branch, because the code only exists locally until
then.

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** →
   **Connect to Git** → pick `Buildstash/docs`.
2. Settings:
   - **Project name**: `buildstash-docs` (matches `name` in `wrangler.jsonc`;
     the site gets `buildstash-docs.pages.dev`)
   - **Production branch**: `cloudflare` while testing, switched to `main` once
     merged (Settings → Builds & deployments)
   - **Framework preset**: **None**. "Next.js" uses the deprecated
     next-on-pages adapter, and "Next.js (Static HTML Export)" skips our
     postbuild step.
   - **Build command**: `bun run build`
   - **Build output directory**: `out`
   - Root directory: leave as `/`
   - Environment variables: none needed. `INKEEP_API_KEY` was only used by the
     removed chat route.
3. Save and deploy. In the build log, check that:
   - dependencies install with **bun** (from `bun.lock`). If it runs
     `npm install` instead, change the build command to
     `bun install && bun run build`.
   - you see the `postbuild:` lines and no errors.

The build log may warn about `wrangler.jsonc`. Pages reads
`pages_build_output_dir` from it, which matches the `out` setting above.

Free plan: 500 builds/month, 1 concurrent build, 20 minute timeout. A build
takes about 30 seconds locally. Every other branch you push gets its own
preview URL (`<branch>.buildstash-docs.pages.dev`).

## 2. Check the pages.dev URL

Open `https://buildstash-docs.pages.dev` (or the branch preview URL) and check:

- [ ] `/`, `/get-setup`, `/api`, `/api/endpoint/builds/list-builds`,
      `/integrations/notifications/slack` load
- [ ] `/get-setup/` and `/get-setup.html` redirect to `/get-setup`
- [ ] `/does-not-exist` shows the 404 page with status 404
- [ ] Search (⌘K) returns results
- [ ] **Copy Markdown** works; `/get-setup.mdx` is `text/markdown`
- [ ] `/llms-full.txt`, `/rss.xml` and an OG image like `/og/root/image.png`
      load
- [ ] Images on `/integrations/sso/okta` load

## 3. Cut over DNS

The `buildstash.com` zone is already on Cloudflare. `docs` is currently a
DNS-only CNAME to `aac24fe5c8c6d841.vercel-dns-017.com` with a 300s TTL.

1. **Workers & Pages → buildstash-docs → Custom domains → Set up a custom
   domain** → `docs.buildstash.com`. Do this first: pointing DNS at
   `pages.dev` before the project knows the domain gives 522 errors.
2. Cloudflare will offer to update the DNS record, or show that one already
   exists. Note down the current `docs` CNAME target (for rollback). The record
   needs to end up as:
   - `docs` → **CNAME** → `buildstash-docs.pages.dev`, **Proxied** (orange
     cloud)

   If the dashboard doesn't change it for you, edit the existing record in
   **DNS → Records** to that.
3. Wait for the custom domain to show **Active** (certificate issued), usually
   a few minutes. Resolvers that cached the old record switch within about 5
   minutes (300s TTL). There's no delete-and-recreate gap, so downtime should be
   minimal.
4. Check:
   ```bash
   curl -sI https://docs.buildstash.com/ | grep -iE "^server|x-vercel"
   ```
   You should see `server: cloudflare` and no `x-vercel-*` headers.

### Rollback

Edit the `docs` record back to CNAME
`aac24fe5c8c6d841.vercel-dns-017.com`, DNS only (grey cloud), and remove the
custom domain from the Pages project. This only helps while the Vercel
project isn't paused.

## 4. Afterwards, in Vercel (once you're happy, not before)

- Vercel project → **Settings → Git → Disconnect**, so pushes to `main` stop
  building on Vercel.
- Remove `docs.buildstash.com` from the project's domains.
- Delete the project, or leave it, whenever you like.

## Later (optional): Cloudflare Image Transformations

The screenshots are already lossless WebP (see `image-export/`). Turning on
Transformations would also serve smaller, resized versions inline (they're
shown at about 550 px, while zoom keeps the full-size file) and AVIF where
supported. It's a zone-wide feature (Images → Transformations →
buildstash.com) and needs a next/image custom loader. Test whether a WAF rule
can limit it to media.buildstash.com before relying on that.
