import { test, expect } from '@playwright/test';
import { caskeyCodingUrl } from '../../src/app/lib/caskeyCodingUrl';

const TRACKING_KEYS = ['theme', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];

function canonicalHref(href: string | null) {
  const url = new URL(href ?? '');
  for (const key of TRACKING_KEYS) url.searchParams.delete(key);
  return url.toString();
}

function expectHandoff(href: string | null) {
  const url = new URL(href ?? '');
  expect(url.protocol).toBe('https:');
  expect(url.hostname).toBe('caskeycoding.com');
  expect(url.searchParams.get('utm_source')).toBe('ericcaskey.com');
  expect(url.searchParams.get('utm_medium')).toBe('cross-site');
  expect(url.searchParams.get('utm_campaign')).toBe('proof-handoff');
}

test('caskeyCodingUrl preserves existing queries and fragments and leaves other hosts alone', () => {
  const href = caskeyCodingUrl(
    'https://caskeycoding.com/case-studies/workflow-orchestration?view=full#safety-checks-result',
    'amazon-safety-checks',
  );
  const url = new URL(href);
  expect(url.searchParams.get('view')).toBe('full');
  expect(url.searchParams.get('utm_source')).toBe('ericcaskey.com');
  expect(url.searchParams.get('utm_medium')).toBe('cross-site');
  expect(url.searchParams.get('utm_campaign')).toBe('proof-handoff');
  expect(url.searchParams.get('utm_content')).toBe('amazon-safety-checks');
  expect(url.hash).toBe('#safety-checks-result');
  expect(caskeyCodingUrl('https://specself.ai/start/')).toBe('https://specself.ai/start/');
  expect(caskeyCodingUrl('/work#projects')).toBe('/work#projects');
  expect(caskeyCodingUrl('/feed.xml')).toBe('/feed.xml');
});

test('server-rendered page-body Caskey Coding anchors carry handoff parameters', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  for (const route of ['/work', '/writing', '/about']) {
    await page.goto(route);
    const anchors = page.locator(`main a[href^="https://caskeycoding.com"]`);
    expect(await anchors.count(), `${route} has Caskey Coding anchors`).toBeGreaterThan(0);
    for (const href of await anchors.evaluateAll(elements => elements.map(element => element.getAttribute('href')))) {
      expectHandoff(href);
    }
  }
  await context.close();
});

test('global chrome and the homepage keep theme-only cross-site links', async ({ page }) => {
  for (const route of ['/', '/work', '/writing', '/about']) {
    await page.goto(route);
    const chromeLinks = page.locator('body > header a[href^="https://caskeycoding.com"], body > footer a[href^="https://caskeycoding.com"]');
    for (const href of await chromeLinks.evaluateAll(elements => elements.map(element => element.getAttribute('href')))) {
      const url = new URL(href ?? '');
      expect(url.searchParams.has('theme')).toBe(true);
      expect(url.search).not.toContain('utm_');
    }
    if (route === '/') {
      const homepageLinks = page.locator('main a[href^="https://caskeycoding.com"]');
      for (const href of await homepageLinks.evaluateAll(elements => elements.map(element => element.getAttribute('href')))) {
        expect(new URL(href ?? '').search).not.toContain('utm_');
      }
    }
  }
});

test('work exposes six interactive proofs, the gallery, and the dated safety-check anchor', async ({ page }) => {
  await page.goto('/work');
  const proofs = page.locator('#interactive-proofs');
  await expect(proofs).toHaveCount(1);
  await expect(proofs.getByRole('heading', { level: 2 })).toHaveText('Interactive proofs');
  await expect(proofs.locator('.proof-row')).toHaveCount(6);
  expect(parseFloat(await proofs.evaluate(element => getComputedStyle(element).scrollMarginTop))).toBeGreaterThan(0);
  const proofHrefs = await proofs.locator('.proof-row').evaluateAll(elements =>
    elements.map(element => element.getAttribute('href')),
  );
  expect(proofHrefs.map(canonicalHref)).toEqual([
    'https://caskeycoding.com/lab/visual-axioms',
    'https://caskeycoding.com/lab/hyperproperties',
    'https://caskeycoding.com/lab/causal-bisect',
    'https://caskeycoding.com/lab/ci-slice',
    'https://caskeycoding.com/lab/six-rounds',
    'https://caskeycoding.com/lab/signal-atlas',
  ]);

  const gallery = page.locator('#projects a[href*="caskeycoding.com/art"]');
  await expect(gallery).toHaveCount(1);
  await expect(gallery).toContainText('First Impressions');

  const amazon = page.locator('article[data-employer="Amazon"] > a').first();
  await expect(amazon).toContainText('1,500,000 cumulative safety checks on workflow executions (as of December 2026)');
  const amazonUrl = new URL(await amazon.getAttribute('href') ?? '');
  expect(amazonUrl.pathname).toBe('/case-studies/workflow-orchestration');
  expect(amazonUrl.hash).toBe('#safety-checks-result');
  expectHandoff(await amazon.getAttribute('href'));

  const loopHarness = page.locator('[data-project="Loop Harness"]');
  await expect(loopHarness.getByRole('link')).toHaveCount(1);
  await expect(loopHarness.getByRole('link')).toHaveAttribute('href', 'https://github.com/CaskeyCoding/loop-harness');
});

test('canonical, OpenGraph, and JSON-LD URLs stay free of campaign parameters', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  for (const route of ['/', '/work', '/writing', '/about']) {
    await page.goto(route);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    const openGraph = await page.locator('meta[property="og:url"]').getAttribute('content');
    expect(canonical, `${route} canonical`).not.toContain('utm_');
    expect(openGraph, `${route} OpenGraph URL`).not.toContain('utm_');
    const schemas = await page.locator('script[type="application/ld+json"]').evaluateAll(elements =>
      elements.map(element => JSON.parse(element.textContent ?? '{}')),
    );
    expect(JSON.stringify(schemas), `${route} JSON-LD`).not.toContain('utm_');
  }
  await context.close();
});
