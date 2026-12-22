# Moving docs.buildstash.com from Vercel to Cloudflare

The site is now a fully static Next.js export (`out/`), served by an
**assets-only Cloudflare Worker** (`wrangler.jsonc`, no `main` script). No
Worker code runs for any request. Static asset requests are free and unlimited,
so nothing counts against the 100k/day Workers quota, and there's no meter like
Vercel's ISR Reads.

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
- New scripts: `bun run preview` (`wrangler dev` on `out/`) and
  `bun run deploy` (`wrangler deploy`).

**In `next dev`, `.mdx` URLs (the Copy Markdown button) now 404**, because the
rewrite is gone. They work in the built site (`bun run build && bun run preview`).

Local wrangler needs **Node ≥ 22.19** (Herd's 24.24 works). Workers Builds
uses Node 24 by default.

## 1. Create the Worker with Git integration (Workers Builds)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a
   repository** → pick the GitHub repo `buildstash/docs`.
2. Settings:
   - **Project name**: `buildstash-docs` (must match `name` in `wrangler.jsonc`)
   - **Production branch**: `main`
   - **Build command**: `bun run build`
   - **Deploy command**: `npx wrangler deploy` (the default)
   - Root directory: leave empty
   - Optional, under non-production branch builds: deploy command
     `npx wrangler versions upload`, to get preview URLs for PRs without
     promoting them.
3. Save and deploy. Check that the build log shows bun installing
   dependencies (from `bun.lock`).

Free plan: 3,000 build minutes/month, 1 concurrent build, 20 minute timeout. A
build takes about 30 seconds locally.

No build-time env vars are needed. `INKEEP_API_KEY` was only used by the
removed chat route.

## 2. Check the workers.dev URL

Open `https://buildstash-docs.<your-subdomain>.workers.dev` and check:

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
Cloudflare won't add a Worker custom domain while a CNAME exists on that
hostname, so the order is:

1. **DNS → Records**: note down the existing `docs` CNAME (for rollback), then
   **delete** it.
2. Straight away: **Workers & Pages → buildstash-docs → Settings → Domains &
   Routes → Add → Custom domain** → `docs.buildstash.com`. Cloudflare creates
   the DNS record and certificate itself.
3. Expect a minute or two of downtime between these two steps, plus up to
   about 5 minutes for resolvers that cached the old record.
4. Check:
   ```bash
   curl -sI https://docs.buildstash.com/ | grep -iE "^server|x-vercel"
   ```
   You should see `server: cloudflare` and no `x-vercel-*` headers.

Optional: once it's live, add the domain to `wrangler.jsonc` so it lives in
config:
`"routes": [{ "pattern": "docs.buildstash.com", "custom_domain": true }]`.

### Rollback

Remove the custom domain from the Worker, then recreate the CNAME
`docs → aac24fe5c8c6d841.vercel-dns-017.com` (DNS only). This only helps
while the Vercel project isn't paused.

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
