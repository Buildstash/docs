// Tells search engines that use IndexNow (Bing, Yandex, Seznam, Naver, Yep)
// which docs pages changed in a deploy, so they re-crawl them within minutes.
// Google doesn't use IndexNow.
//
// Run by .github/workflows/indexnow.yml after each push:
//   node scripts/indexnow.mjs --wait-for <commit>
// waits until docs.buildstash.com serves that commit (read from
// /build-info.json, written by postbuild), then submits the pages that changed
// since the commit that was live before it.
//
// To try it locally without sending anything:
//   node scripts/indexnow.mjs --from <commit> --to <commit> --dry-run
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const HOST = 'docs.buildstash.com';
const SITE = `https://${HOST}`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const WAIT_MINUTES = 20;
const POLL_SECONDS = 20;

// The key is public by design: search engines check it against this file.
const keyFile = readdirSync('public').find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
if (!keyFile) fail('no IndexNow key file (32 hex characters + .txt) in public/');
const KEY = readFileSync(`public/${keyFile}`, 'utf8').trim();

function fail(message) {
  console.error(`indexnow: ${message}`);
  process.exit(1);
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function isCommit(ref) {
  // GitHub gives an all-zeros "before" commit when a push creates the branch.
  if (!ref || /^0+$/.test(ref)) return false;
  try {
    execFileSync('git', ['cat-file', '-e', `${ref}^{commit}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function liveCommit() {
  try {
    const res = await fetch(`${SITE}/build-info.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return undefined;
    return (await res.json()).commit ?? undefined;
  } catch {
    return undefined;
  }
}

// Same URL rules as lib/source.tsx: content/guide is served at the site root,
// content/integrations at /integrations and content/api at /api.
function urlForContentFile(path) {
  const match = path.match(/^content\/(guide|integrations|api)\/(.+)\.mdx$/);
  if (!match) return undefined;
  const base = { guide: '', integrations: '/integrations', api: '/api' }[match[1]];
  const slug = match[2].replace(/(^|\/)index$/, '');
  return `${SITE}${`${base}${slug ? `/${slug}` : ''}` || '/'}`;
}

function changedUrls(from, to) {
  const urls = new Set();
  const lines = git('diff', '--name-status', '-M', from, to, '--', 'content', 'openapi.json').split('\n');
  for (const line of lines.filter(Boolean)) {
    const [, ...paths] = line.split('\t');
    // Renames list the old and new path; both URLs changed (one is now gone).
    for (const path of paths) {
      if (path === 'openapi.json') {
        // The API reference pages render from the spec, so all of them change.
        for (const file of git('ls-tree', '-r', '--name-only', to, 'content/api/endpoint').split('\n')) {
          const url = urlForContentFile(file);
          if (url) urls.add(url);
        }
      } else {
        const url = urlForContentFile(path);
        if (url) urls.add(url);
      }
    }
  }
  return [...urls].sort();
}

async function submit(urls) {
  // Search engines fetch the key file to check the submission is ours.
  const keyRes = await fetch(`${SITE}/${keyFile}`, { cache: 'no-store' }).catch(() => undefined);
  if (!keyRes?.ok || (await keyRes.text()).trim() !== KEY) {
    fail(`${SITE}/${keyFile} isn't serving the key yet`);
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${keyFile}`, urlList: urls }),
  });
  // 200: accepted. 202: accepted, key check still pending.
  if (res.status !== 200 && res.status !== 202) {
    fail(`IndexNow returned ${res.status} ${await res.text()}`);
  }
  console.log(`indexnow: submitted ${urls.length} URL(s), IndexNow returned ${res.status}`);
}

const dryRun = process.argv.includes('--dry-run');
let from = arg('--from');
let to = arg('--to');
const waitFor = arg('--wait-for');

if (waitFor) {
  // The commit live before this deploy is the base for what changed.
  const before = await liveCommit();
  console.log(`indexnow: live commit is ${before ?? 'unknown'}, waiting for ${waitFor}`);
  const deadline = Date.now() + WAIT_MINUTES * 60_000;
  let live = before;
  while (live !== waitFor) {
    if (Date.now() > deadline) {
      // A push to a branch that isn't deployed to production, a failed build,
      // or a newer push that replaced this one. Not an error.
      console.log(`indexnow: ${waitFor} wasn't live after ${WAIT_MINUTES} minutes, so nothing was submitted`);
      process.exit(0);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_SECONDS * 1000));
    live = await liveCommit();
  }
  to = waitFor;
  from = before && before !== waitFor && isCommit(before) ? before : arg('--fallback-from');
  if (!from || !isCommit(from)) {
    // The commit was already live when this run started, and the push created
    // the branch, so there's nothing to compare it with.
    console.log('indexnow: no earlier commit to compare with, so nothing was submitted');
    process.exit(0);
  }
}

if (!from || !to) fail('usage: --wait-for <commit> [--fallback-from <commit>] | --from <commit> --to <commit> [--dry-run]');
if (!isCommit(from) || !isCommit(to)) fail(`unknown commit: ${isCommit(from) ? to : from}`);
from = git('rev-parse', from);
to = git('rev-parse', to);

const urls = changedUrls(from, to);
console.log(`indexnow: ${urls.length} page(s) changed between ${from.slice(0, 7)} and ${to.slice(0, 7)}`);
for (const url of urls) console.log(`  ${url}`);

if (urls.length === 0) process.exit(0);
if (dryRun) {
  console.log('indexnow: dry run, nothing submitted');
  process.exit(0);
}
await submit(urls);
