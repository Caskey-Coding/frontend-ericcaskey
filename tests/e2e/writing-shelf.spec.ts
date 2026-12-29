import { test, expect } from '@playwright/test';

// EC-WRITING-1: the /writing shelf is built at prebuild time by joining the
// curated content/writing-shelf.yaml (membership + editorNote) against
// caskeycoding.com/blog-index.json (title + date + url). These assertions pin
// the FEED-sourced titles/dates. The whole point of the feature is that the
// shelf tracks the canonical blog rather than a hardcoded copy that drifts.

// The twelve expected titles, as published in the feed (note entry 10: the feed
// title "Building a Personal Finance Reviewer..." replaces the previously
// hardcoded "Building an AI Finance App").
const EXPECTED_TITLES = [
  'Layout Checks Without a Vision Model',
  'Building a 100/100 Serverless MCP Server on AWS Lambda',
  'Spec-Driven Folder Structure: Keeping It Trustworthy',
  'One app instead of three: ten days with Orca, the open-source agent workspace',
  'What survives when the session dies',
  'Coding agent rules that hold, and the guard that did not',
  'The Marathon I Wanted My Kids to See',
  'Spec-Driven Development Folder Structure: Template and Example',
  'Pricing 215 million options a second with SIMD C++',
  "Best Feature Is Saying 'I Don't Know'", // Ballast (apostrophes)
  'Building a Personal Finance Reviewer: What Survived the Rewrite',
  'Designing Safety Guardrails for Distributed Workflow Orchestration',
];

function withoutTracking(href: string | null) {
  const url = new URL(href ?? '');
  for (const key of ['theme', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    url.searchParams.delete(key);
  }
  return url.href;
}

test('/writing renders the twelve curated essays with feed-sourced titles', async ({
  page,
}) => {
  const response = await page.goto('/writing');
  expect(response, 'no response for /writing').not.toBeNull();
  expect(response!.status(), '/writing returned non-200').toBe(200);

  // Exactly twelve essay rows (each essay is one h2 heading in the shelf).
  const headings = page.locator('article section h2');
  await expect(headings, 'expected exactly twelve essay rows').toHaveCount(12);
  await expect(headings.first()).toHaveText('Layout Checks Without a Vision Model');
  await expect(page.locator('article header .coord')).toContainText('12 selected');

  const newestLink = page.locator('article section a').first();
  // CrossSiteLink adds the active theme and handoff campaign; the destination
  // must still be the exact canonical post.
  expect(withoutTracking(await newestLink.getAttribute('href'))).toBe(
    'https://caskeycoding.com/blog/layout-checks-without-a-vision-model',
  );
  await expect(newestLink.locator('p')).toHaveText([
    'December 28, 2026',
    'Seven fixed rules for what a type check never sees: overlapping labels, small tap targets, weak contrast, and jumpy transitions, including two places my own checks let a failure through.',
    'Caskey Coding',
  ]);

  const marathonLink = page.locator(
    'article section a[href*="the-marathon-i-wanted-my-kids-to-see"]',
  );
  expect(withoutTracking(await marathonLink.getAttribute('href'))).toBe(
    'https://caskeycoding.com/blog/the-marathon-i-wanted-my-kids-to-see',
  );
  await expect(marathonLink.locator('p')).toHaveText([
    'November 2, 2026',
    'A return to running, a New York finish, and the example I wanted to set for my kids.',
    'Caskey Coding',
  ]);

  for (const title of EXPECTED_TITLES) {
    await expect(
      page.locator('body'),
      `missing expected essay title: ${title}`,
    ).toContainText(title);
  }

  // Every row links to its caskeycoding.com/blog post.
  const postLinks = page.locator('a[href*="caskeycoding.com/blog/"]');
  expect(await postLinks.count(), 'expected at least twelve blog links').toBeGreaterThanOrEqual(12);
});

test('/writing links the reference guides and the Public MCP docs', async ({
  page,
}) => {
  await page.goto('/writing');
  const block = page.locator('article nav[aria-labelledby="reference-heading"]');
  await expect(block.locator('h2')).toHaveText('Reference guides & Public MCP');

  const links = block.locator('a');
  await expect(links).toHaveCount(4);
  const hrefs = await links.evaluateAll((els) =>
    els.map((el) => {
      // CrossSiteLink adds the active theme and handoff campaign after hydration.
      const url = new URL((el as HTMLAnchorElement).href);
      for (const key of ['theme', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
        url.searchParams.delete(key);
      }
      return url.href;
    }),
  );
  expect(hrefs).toEqual([
    'https://caskeycoding.com/guides/public-mcp',
    'https://caskeycoding.com/guides/ballast',
    'https://caskeycoding.com/guides/loop-harness',
    'https://caskeycoding.com/mcp',
  ]);

  // Text-only block: no image, and nothing for the page to preload for it.
  await expect(block.locator('img')).toHaveCount(0);
});

test('/writing reflects the feed, not the stale hardcoded copy', async ({
  page,
}) => {
  await page.goto('/writing');
  const body = page.locator('body');

  // The newest essay date comes from the feed, and the replaced folder
  // architecture essay stays off the curated shelf.
  await expect(body).toContainText('December 28, 2026');
  await expect(body).not.toContainText('Spec-Driven Development and the Folder Architecture That Makes It Work');
  await expect(body).not.toContainText('June 20, 2025');

  // finance essay title now comes from the feed, not the old shortened copy.
  await expect(body).not.toContainText('Building an AI Finance App');
});
