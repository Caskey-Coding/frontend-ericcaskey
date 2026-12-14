import { test, expect } from '@playwright/test';

const routes = ['/', '/about', '/work', '/writing', '/contact', '/privacy'];
test.use({ reducedMotion: 'reduce' });

for (const theme of ['light', 'dark'] as const) {
  for (const width of [320, 390, 1440]) {
    test(`dossier route matrix ${theme} ${width}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
      // No analytics or contact request leaves this local browser run.
      await page.route(/google-analytics|googletagmanager/, route => route.abort());
      await page.route('**/contact', route => route.request().method() === 'POST' ? route.abort() : route.fallback());
      await page.addInitScript(() => {
        const metrics = { lcp: 0, cls: 0 };
        Object.assign(window, { dossierMetrics: metrics });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) metrics.lcp = entry.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
            if (!shift.hadRecentInput) metrics.cls += shift.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      const results = [];
      for (const path of routes) {
        const response = await page.goto(`${path}?theme=${theme}`);
        expect(response?.status(), path).toBe(200);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.locator('main h1')).toHaveCount(1);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://ericcaskey.com${path === '/' ? '' : path}`);
        const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
        expect(dimensions.scroll, path).toBeLessThanOrEqual(width);
        const name = path === '/' ? 'home' : path.slice(1);
        await page.screenshot({ path: testInfo.outputPath(`${width}-${name}-${theme}.png`), fullPage: true });
        if (path === '/contact') await page.screenshot({ path: testInfo.outputPath(`${width}-contact-${theme}-first-screen.png`) });
        results.push({ path, ...dimensions, metrics: await page.evaluate(() => (window as unknown as { dossierMetrics: object }).dossierMetrics) });

        // Browser keyboard behavior: real Tab/Enter on skip and navigation.
        await page.keyboard.press('Tab');
        await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
        expect(await page.getByRole('link', { name: 'Skip to content' }).evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#main$/);

        // WCAG text-spacing overrides; checks do not conceal overflow.
        await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-bottom: 2em !important; }' });
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} text spacing`).toBeLessThanOrEqual(width);
      }
      await testInfo.attach('route-matrix-and-lab-observations', { body: JSON.stringify({ browser: 'Chromium', theme, width, cache: 'new context, warm after first navigation; no throttling', results }, null, 2), contentType: 'application/json' });
    });
  }
}
