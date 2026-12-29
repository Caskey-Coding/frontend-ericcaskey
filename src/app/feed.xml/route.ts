import writingShelf from '../../data/writing-shelf.json';
import { buildFeed } from '../lib/feed';

// Static route handler: the export build writes the feed to out/. /feed.xml is
// the canonical URL and /rss.xml is an alias serving the same document.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(buildFeed(writingShelf.essays), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
