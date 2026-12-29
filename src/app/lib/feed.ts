// RSS 2.0 feed for the /writing shelf. Items come from the same generated
// src/data/writing-shelf.json the page renders, so there is no second list.
// Canonical at /feed.xml, with /rss.xml as an identical alias.
const SITE = 'https://ericcaskey.com';

export type FeedEntry = {
  title: string;
  url: string;
  publishedDate: string;
  editorNote: string;
};

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Canonical address: no UTM tags, theme parameter or fragment. */
function canonicalUrl(url: string): string {
  const { origin, pathname } = new URL(url);
  return `${origin}${pathname}`;
}

/** "Month D, YYYY" to an RFC 822 date, pinned to UTC on every build machine. */
function pubDate(publishedDate: string): string {
  const date = new Date(`${publishedDate} 00:00:00 UTC`);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`feed: unparseable date "${publishedDate}"`);
  }
  return date.toUTCString();
}

export function buildFeed(entries: FeedEntry[]): string {
  const items = entries.map((entry) => {
    const url = escapeXml(canonicalUrl(entry.url));
    return `    <item>
      <title>${escapeXml(entry.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${pubDate(entry.publishedDate)}</pubDate>
      <description>${escapeXml(entry.editorNote)}</description>
    </item>
`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Eric Caskey: Selected writing</title>
    <link>${SITE}/writing</link>
    <description>Selected essays by Eric Caskey on software engineering, running, and family.</description>
    <language>en-us</language>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />
${items.join('')}  </channel>
</rss>
`;
}
