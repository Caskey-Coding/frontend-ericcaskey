import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { buildFeed } from '../../src/app/lib/feed';

type Item = { title: string; link: string; guid: string; pubDate: string; description: string };

/** Parse with the browser's strict XML parser; malformed XML fails the test. */
async function parseFeed(page: Page, xml: string): Promise<Item[]> {
  return page.evaluate((source) => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    const error = doc.querySelector('parsererror');
    if (error) throw new Error(`invalid XML: ${error.textContent}`);
    if (doc.documentElement.getAttribute('version') !== '2.0') throw new Error('not RSS 2.0');
    return [...doc.querySelectorAll('channel > item')].map((item) => {
      const text = (tag: string) => item.querySelector(tag)?.textContent ?? '';
      return {
        title: text('title'),
        link: text('link'),
        guid: text('guid'),
        pubDate: text('pubDate'),
        description: text('description'),
      };
    });
  }, xml);
}

test('every /writing entry is in the feed, in order, with its canonical URL', async ({
  page,
  request,
}) => {
  const response = await request.get('/feed.xml');
  expect(response.status()).toBe(200);
  await page.goto('/writing');
  const items = await parseFeed(page, await response.text());

  // The curated slugs are the source of truth for membership.
  const slugs = [
    ...readFileSync('content/writing-shelf.yaml', 'utf8').matchAll(/^\s*- slug:\s*(\S+)/gm),
  ].map((match) => match[1]);
  expect(slugs.length).toBeGreaterThan(0);
  const canonical = slugs.map((slug) => `https://caskeycoding.com/blog/${slug}`);
  expect(items.map((item) => item.link)).toEqual(canonical);
  expect(items.map((item) => item.guid)).toEqual(canonical);

  // The rendered shelf is what a reader sees; the feed must match it.
  const rows = await page.locator('article section a').evaluateAll((links) =>
    links.map((link) => ({
      title: link.querySelector('h2')?.textContent ?? '',
      date: link.querySelector('p')?.textContent ?? '',
      note: link.querySelectorAll('p')[1]?.textContent ?? '',
    })),
  );
  expect(
    items.map((item) => ({
      title: item.title,
      date: new Date(item.pubDate).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        dateStyle: 'long',
      }),
      note: item.description,
    })),
  ).toEqual(rows);
});

test('/rss.xml serves the same document as the canonical /feed.xml', async ({ request }) => {
  const [rss, feed] = await Promise.all([request.get('/rss.xml'), request.get('/feed.xml')]);
  expect(feed.status()).toBe(200);
  expect(rss.status()).toBe(200);
  expect(await feed.text()).toContain('href="https://ericcaskey.com/feed.xml" rel="self"');
  expect(await feed.text()).toBe(await rss.text());
});

test('feed links drop tracking parameters and text is escaped', async ({ page }) => {
  const [item] = await parseFeed(
    page,
    buildFeed([
      {
        title: 'Guards & <gates>',
        url: 'https://caskeycoding.com/blog/example?utm_source=ericcaskey&utm_medium=referral&theme=dark#top',
        publishedDate: 'December 23, 2026',
        editorNote: '"Quoted" & plain',
      },
    ]),
  );
  expect(item).toEqual({
    title: 'Guards & <gates>',
    link: 'https://caskeycoding.com/blog/example',
    guid: 'https://caskeycoding.com/blog/example',
    pubDate: 'Wed, 23 Dec 2026 00:00:00 GMT',
    description: '"Quoted" & plain',
  });
});

for (const path of ['/', '/about', '/work', '/writing', '/contact', '/privacy']) {
  test(`${path} advertises the feed in the head and footer`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.locator('head link[rel="alternate"][type="application/rss+xml"]'),
    ).toHaveAttribute('href', 'https://ericcaskey.com/feed.xml');
    await expect(
      page.locator('footer').getByRole('link', { name: 'RSS', exact: true }),
    ).toHaveAttribute('href', '/feed.xml');
  });
}
