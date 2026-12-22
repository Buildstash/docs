import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  // Fully static build (written to out/) and served by Cloudflare as static
  // assets: no server code at runtime. See wrangler.jsonc.
  output: 'export',
  reactStrictMode: true,
  allowedDevOrigins: ['127.0.0.1'],
  images: {
    // No image optimization server in a static export, so images are served
    // as-is (the docs screenshots on media.buildstash.com are pre-optimized).
    unoptimized: true,
  },
  // Note: rewrites/redirects/headers don't apply to a static export. The
  // `/<page>.mdx` markdown files are written by scripts/postbuild.mjs, and
  // headers/redirects live in public/_headers and public/_redirects.
};

export default withMDX(config);
