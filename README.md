# Buildstash Docs

Documentation for [Buildstash](https://buildstash.com) - a platform for managing software binaries and releases.

Content is organized within 3 parent sections:
- Documentation (core docs for Buildstash)
- API
- Integrations

These docs are built using the excellent [Fumadocs](https://fumadocs.dev/).

## Contributions

We welcome contributions to improve these docs! If you spot a mistake please open an issue or submit a pull request.

General improvements to the docs are also welcomed via PRs.

## Running locally

Run development server:

```bash
bun run dev
# or
npm run dev
# or
pnpm dev
# or
yarn dev
```

Open http://localhost:3000 with your browser to test.

## Building and deploying

The site is a fully static export, hosted on Cloudflare Pages (see `wrangler.jsonc`). Pushes to `main` are built and deployed by Cloudflare Pages; other branches get preview deployments.

```bash
bun run build     # static export to out/
bun run preview   # serve out/ locally with wrangler pages dev (needs Node >= 22.19)
```

## License

Code samples are MIT licensed. All other text and image content is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

See [full license details](https://github.com/Buildstash/docs/blob/live/LICENSE).

## More about Buildstash

Some other useful links

- [View these docs live](https://docs.buildstash.com)
- [Buildstash.com](https://buildstash.com)
