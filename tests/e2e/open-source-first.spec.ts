import { test, expect, type Page } from '@playwright/test';

// Home copy (caskeycoding-specs content-strategy 031, "Home amendment,
// 2026-11-21") and the /work project tiles from 031, acceptance criterion 4.
// Runs against the local production build in Chromium at desktop width and at
// a 390px phone width. It proves rendering and link resolution there, not the
// deployed site.

test.use({ reducedMotion: 'reduce' });

const HERO_INTRO =
  'I architect multi-region control planes and deterministic guardrails for automated infrastructure and AI-assisted delivery: systems behind 1,500,000 cumulative pre-execution safety checks on workflow executions and 3,000,000 standardized monitors in production at Amazon, paired with open-source evaluation gates and agent verification tools.';
const HERO_ACTION = 'Explore my platform experiments →';

// Home "Selected projects": project name, then its action links in order.
const HOME_PROJECTS: Array<[string, Array<[string, string]>]> = [
  ['Ballast', [
    ['Read the Ballast guide', 'https://caskeycoding.com/guides/ballast'],
  ]],
  ['Loop Harness', [
    ['Read the Loop Harness guide', 'https://caskeycoding.com/guides/loop-harness'],
    ['Inspect the protocol', 'https://github.com/CaskeyCoding/loop-harness'],
  ]],
  ['Caskey Coding Public MCP', [
    ['Explore Public MCP', 'https://caskeycoding.com/mcp'],
  ]],
  ['SpecSelf', [
    ['Explore SpecSelf', 'https://specself.ai'],
    ['Try the worked example', 'https://specself.ai/start/'],
  ]],
];

// Card name, then each action's accessible name and target, in order.
const CARD_LINKS: Array<[string, Array<[string, string]>]> = [
  ['Ballast', [
    ['Read the Ballast case study →', 'https://caskeycoding.com/case-studies/ballast'],
    ['Inspect the source →', 'https://github.com/CaskeyCoding/ballast'],
  ]],
  ['Loop Harness', [
    ['Inspect Loop Harness on GitHub →', 'https://github.com/CaskeyCoding/loop-harness'],
  ]],
  ['Caskey Coding Public MCP', [
    ['Read the Public MCP docs →', 'https://caskeycoding.com/mcp'],
    ['Inspect the source →', 'https://github.com/CaskeyCoding/caskeycoding-public-mcp'],
  ]],
  ['SpecSelf', [
    ['Explore SpecSelf →', 'https://specself.ai'],
    ['Inspect SpecSelf Starter →', 'https://github.com/CaskeyCoding/specself-starter'],
  ]],
];

// Every external target the /work tiles and the home copy link to.
const NEW_EXTERNAL_LINKS = [
  'https://caskeycoding.com',
  'https://caskeycoding.com/guides/ballast',
  'https://caskeycoding.com/guides/loop-harness',
  'https://caskeycoding.com/mcp',
  'https://caskeycoding.com/art',
  'https://specself.ai/start/',
  'https://caskeycoding.com/case-studies/ballast',
  'https://github.com/CaskeyCoding/ballast',
  'https://github.com/CaskeyCoding/loop-harness',
  'https://github.com/CaskeyCoding/caskeycoding-public-mcp',
  'https://github.com/CaskeyCoding/specself-starter',
  'https://specself.ai',
];

// CrossSiteLink rewrites the href after hydration (adds ?theme=, and URL
// serialization adds a root slash); compare normalized URLs without tracking.
function withoutTracking(href: string | null) {
  const url = new URL(href ?? '');
  for (const key of ['theme', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    url.searchParams.delete(key);
  }
  return url.toString();
}

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `${label}: horizontal overflow`).toBeLessThanOrEqual(clientWidth);
}

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'phone 390px', width: 390, height: 844 },
]) {
  test.describe(`open-source-first at ${viewport.name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
    });

    test('hero shows the role, the one-sentence intro, and a single action', async ({ page }) => {
      await page.goto('/');
      const hero = page.locator('header.identity-hero');
      // 006 R1 makes terminal label/value syntax optional; preserve the role.
      await expect(hero.getByText('Platform engineer', { exact: true })).toBeVisible();
      await expect(hero.locator('[data-intro]')).toHaveText(HERO_INTRO);
      await expect(hero.locator('[data-intro]')).toBeVisible();
      const links = hero.getByRole('link');
      await expect(links).toHaveCount(1);
      await expect(links.first()).toHaveAccessibleName(HERO_ACTION);
      await expect(links.first()).toHaveAttribute('href', '/work#projects');
      await expectNoHorizontalOverflow(page, '/');
    });

    test('home shows Selected projects, Writing and Get in touch in order, with their links', async ({ page }) => {
      await page.goto('/');
      const headings = page.locator('main h2');
      await expect(headings).toHaveText(['Selected projects', 'Writing', 'Get in touch']);
      const projects = page.locator('main [data-home-project]');
      await expect(projects).toHaveCount(HOME_PROJECTS.length);
      for (const [index, [name, links]] of HOME_PROJECTS.entries()) {
        const entry = projects.nth(index);
        await expect(entry).toHaveAttribute('data-home-project', name);
        await expect(entry.locator('strong')).toHaveText(name);
        const anchors = entry.getByRole('link');
        await expect(anchors).toHaveCount(links.length);
        for (const [linkIndex, [label, href]] of links.entries()) {
          await expect(anchors.nth(linkIndex)).toHaveAccessibleName(label);
          await expect(anchors.nth(linkIndex)).toBeVisible();
          expect(withoutTracking(await anchors.nth(linkIndex).getAttribute('href'))).toBe(withoutTracking(href));
        }
      }
      await expect(page.locator('main').getByRole('link', { name: 'Browse selected writing', exact: true })).toHaveAttribute('href', '/writing');
      await expect(page.locator('main').getByRole('link', { name: 'Send me a note', exact: true })).toHaveAttribute('href', '/contact');
      await expect(page.locator('main [data-project], main [data-employer]')).toHaveCount(0);
      await expect(page.locator('main .project-status')).toHaveCount(0);
      await expectNoHorizontalOverflow(page, '/');
    });

    test('the primary hero action opens /work with the project tiles in view', async ({ page }) => {
      await page.goto('/');
      await page.locator('.identity-cta').getByRole('link', { name: HERO_ACTION }).click();
      await expect(page).toHaveURL(/\/work#projects$/);
      const section = page.locator('section#projects');
      await expect(section).toHaveCount(1);
      await expect(section.locator('.sr-tiles')).toBeInViewport();
      for (const [name, links] of CARD_LINKS) {
        const tile = section.locator(`.sr-tile[data-project="${name}"]`);
        await expect(tile).toHaveCount(1);
        const anchors = tile.getByRole('link');
        await expect(anchors).toHaveCount(links.length);
        for (const [index, [label, href]] of links.entries()) {
          await expect(anchors.nth(index)).toHaveAccessibleName(label);
          expect(withoutTracking(await anchors.nth(index).getAttribute('href'))).toBe(withoutTracking(href));
        }
      }
      const mcpStatus = section.locator('.sr-tile[data-project="Caskey Coding Public MCP"] span.project-status');
      await expect(mcpStatus).toHaveText('status: shipped');
      await expect(mcpStatus).toHaveAttribute('title', 'Public versioned release');
      await expectNoHorizontalOverflow(page, '/work');
    });

    test('/about has no horizontal overflow', async ({ page }) => {
      await page.goto('/about');
      await expectNoHorizontalOverflow(page, '/about');
    });
  });
}

test('every external link the /work tiles and the home copy use returns HTTP 200', async ({ request }) => {
  for (const url of NEW_EXTERNAL_LINKS) {
    const response = await request.get(url, { maxRedirects: 5, timeout: 20_000 });
    expect(response.status(), url).toBe(200);
  }
});
