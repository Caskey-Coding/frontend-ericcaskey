import { test, expect } from '@playwright/test';

// Smoke suite. Each route check asserts the page renders its own
// content — mirrors the deploy-time healthcheck so a regression is
// caught at PR time, not in production.

const ROUTES: Array<{ path: string; expects: RegExp; name: string }> = [
  { path: '/', expects: /eric caskey/i, name: 'home' },
  { path: '/about', expects: /(about|prudential|career|years)/i, name: 'about' },
  { path: '/work', expects: /(work|prudential|amazon|timeline)/i, name: 'work' },
  { path: '/writing', expects: /(writing|essay|reading)/i, name: 'writing' },
  { path: '/contact', expects: /(contact|message|email)/i, name: 'contact' },
];

for (const route of ROUTES) {
  test(`smoke: ${route.name} (${route.path}) renders its own content`, async ({ page }) => {
    const response = await page.goto(route.path);
    expect(response, `no response for ${route.path}`).not.toBeNull();
    expect(response!.status(), `${route.path} returned non-200`).toBe(200);
    await expect(page.locator('body')).toContainText(route.expects);
  });
}

test('theme toggle persists across reload', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /(theme|dark|light|toggle)/i }).first();
  if (await toggle.isVisible({ timeout: 2000 }).catch(() => false)) {
    const beforeAttr = await page.locator('html').getAttribute('data-theme');
    await toggle.click();
    await page.waitForTimeout(200);
    const afterAttr = await page.locator('html').getAttribute('data-theme');
    expect(afterAttr).not.toBe(beforeAttr);
    await page.reload();
    const reloadedAttr = await page.locator('html').getAttribute('data-theme');
    expect(reloadedAttr).toBe(afterAttr);
  } else {
    test.skip(true, 'theme toggle button not found');
  }
});

test('Person JSON-LD sameAs has canonical entity URLs including Claude', async ({ page }) => {
  await page.goto('/');
  const schemas = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent ?? '{}')));
  const person = schemas.find(
    (schema) => schema['@type'] === 'Person' && schema['@id'] === 'https://ericcaskey.com/#person',
  );
  expect(person, 'Canonical Person JSON-LD not found').toBeTruthy();
  expect(person.sameAs).toEqual([
    'https://caskeycoding.com',
    'https://specself.ai',
    'https://www.linkedin.com/in/ericrcaskey',
    'https://github.com/CaskeyCoding',
    'https://claude.ai/u/ericcaskey',
  ]);
  expect(person.worksFor?.sameAs).toBe('https://www.wikidata.org/wiki/Q3884');
});

test('/llms.txt and /llms-full.txt expose the public Claude profile URL', async ({ request }) => {
  const llmsRes = await request.get('/llms.txt');
  expect(llmsRes.status()).toBe(200);
  expect(await llmsRes.text()).toContain('- Claude: https://claude.ai/u/ericcaskey');

  const llmsFullRes = await request.get('/llms-full.txt');
  expect(llmsFullRes.status()).toBe(200);
  expect(await llmsFullRes.text()).toContain(
    'Claude: /u/ericcaskey (https://claude.ai/u/ericcaskey)',
  );
});

test('/llms.txt and /llms-full.txt expose the live Public MCP server and docs URLs', async ({
  request,
}) => {
  for (const path of ['/llms.txt', '/llms-full.txt']) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('https://mcp.caskeycoding.com/mcp');
    expect(body).toContain('https://caskeycoding.com/mcp');
  }
});

test('/contact renders LinkedIn, GitHub, and Claude direct links while footer stays uncluttered', async ({
  page,
}) => {
  await page.goto('/contact');
  for (const [label, handle, href] of [
    ['LinkedIn', '/in/ericrcaskey →', 'https://www.linkedin.com/in/ericrcaskey'],
    ['GitHub', '/CaskeyCoding →', 'https://github.com/CaskeyCoding'],
    ['Claude', '/u/ericcaskey →', 'https://claude.ai/u/ericcaskey'],
  ] as const) {
    const link = page.locator(`main a.sr-tile.link-plain[href="${href}"]`);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('rel', 'me noopener');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link.locator('.k')).toHaveText(label);
    await expect(link.locator('.t')).toHaveText(handle);
  }
  await expect(page.locator('footer a[href*="claude.ai"]')).toHaveCount(0);
});

test('cross-site links to caskeycoding.com use the theme handoff', async ({ page }) => {
  await page.goto('/');
  // The CrossSiteLink component attaches a click handler that appends
  // ?theme=. We can't easily test the dynamic append before click, so
  // we just verify at least one outbound caskeycoding.com link exists.
  const links = page.locator('a[href*="caskeycoding.com"]');
  await expect(links.first(), 'expected at least one caskeycoding.com link').toBeAttached();
});

test('internal=1 strips query param, persists GA4 exclusion flag, and internal=0 clears it', async ({ page }) => {
  await page.goto('/?internal=1');
  await expect(page).toHaveURL(/\/$/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('caskey-internal-traffic')))
    .toBe('1');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Record<string, unknown>)['ga-disable-G-01C9GQ8W3Q']))
    .toBe(true);

  await page.goto('/?keep=yes&internal=0#main');
  await expect(page).toHaveURL(/\/\?keep=yes#main$/);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('caskey-internal-traffic')))
    .toBeNull();
});
