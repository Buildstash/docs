// Runs before `next build`. The RSS feed dates each page by its last git
// commit (see lib/rss.ts), which needs the full history. CI checkouts are
// often shallow, so fetch the rest if needed. Never fails the build: without
// full history the feed just leaves out pubDate.
import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

try {
  if (git('rev-parse', '--is-shallow-repository') === 'true') {
    console.log('ensure-git-history: shallow clone, fetching full history');
    try {
      git('fetch', '--unshallow', '--quiet', 'origin');
    } catch {
      // The repo is public, so this works even if origin has no credentials
      git('fetch', '--unshallow', '--quiet', 'https://github.com/Buildstash/docs.git');
    }
  }
  console.log(`ensure-git-history: ${git('rev-list', '--count', 'HEAD')} commits available`);
} catch (e) {
  console.warn(`ensure-git-history: could not get full git history, so RSS items will have no pubDate (${e.message.split('\n')[0]})`);
}
