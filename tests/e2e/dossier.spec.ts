import { test, expect } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

// Spec 006: tests exercise the exported pages, not source/class presence.
test('Home introduces the person and separates career from personal projects', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('header[data-identity="spec"]');
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Eric Caskey');
  await expect(hero.getByText('Platform engineer', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Career context')).toContainText('Senior Software Engineer at Amazon');
  await expect(page.getByLabel('Career context')).toContainText('Previously: Prudential Financial');
  await expect(page.getByLabel('Career context')).toContainText('No employer endorsement is implied.');
  expect((await hero.locator('img').boundingBox())!.width).toBeGreaterThan(100);
  expect(await hero.evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
});

for (const width of [320, 390, 1440]) {
test(`Work local navigation supports pointer, keyboard and direct deep links at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  for (const [label, id] of [['Experience', 'experience'], ['Selected builds', 'projects'], ['Interactive proofs', 'interactive-proofs']]) {
    await page.goto('/work');
    const link = page.getByRole('navigation', { name: 'On this page' }).getByRole('link', { name: label });
    await expect(link).toHaveAttribute('href', `#${id}`);
    for (const method of ['pointer', 'keyboard', 'direct']) {
      if (method === 'pointer') await link.click();
      else if (method === 'keyboard') { await link.focus(); await page.keyboard.press('Enter'); }
      else await page.goto(`/work#${id}`);
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      const top = (await page.locator(`section#${id}`).boundingBox())!.y;
      const header = (await page.locator('body > header').boundingBox())!;
      expect(top).toBeGreaterThanOrEqual(header.y + header.height);
      expect(top).toBeLessThan(200);
    }
  }
});
}

test('primary navigation controls provide 44px targets on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/');
  for (const link of await page.getByRole('navigation', { name: 'Primary', exact: true }).getByRole('link').all()) {
    const box = (await link.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test('Contact associates confidentiality guidance with the message, below the early fields', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/contact');
  const notice = page.getByText('Please leave confidential details out of your message.', { exact: true });
  await expect(notice).toBeVisible();
  await expect(page.getByRole('textbox', { name: "What's this about?" })).toHaveAccessibleDescription('Please leave confidential details out of your message.');
  const email = (await page.getByRole('textbox', { name: 'Email', exact: true }).boundingBox())!;
  expect((await notice.boundingBox())!.y).toBeGreaterThan(email.y + email.height);
  expect(email.y + email.height).toBeLessThan(844);
  await expect(page.locator('footer').getByRole('link', { name: 'Privacy', exact: true })).toHaveAttribute('href', '/privacy');
});

for (const theme of ['light', 'dark']) {
  test(`contact pending and honeypot preserve the request contract in ${theme}`, async ({ page }) => {
    let posts = 0;
    let release: () => void = () => {};
    const response = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/contact', async route => {
      if (route.request().method() !== 'POST') return route.fallback();
      posts++;
      expect(route.request().postDataJSON()).toEqual({ name: 'Local test', email: 'local@example.com', message: 'A local intercepted message.' });
      await response;
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto(`/contact?theme=${theme}`);
    await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('Local test');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('local@example.com');
    await page.getByRole('textbox', { name: "What's this about?" }).fill('A local intercepted message.');
    await page.locator('input[name="company"]').evaluate((el: HTMLInputElement) => { el.value = 'bot'; });
    await page.getByRole('button', { name: 'Send message' }).click();
    expect(posts).toBe(0);
    await page.locator('input[name="company"]').evaluate((el: HTMLInputElement) => { el.value = ''; });
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    release();
    await expect(page.getByText(/Message sent/)).toBeVisible();
    expect(posts).toBe(1);
  });
}

for (const theme of ['light', 'dark']) {
  test(`Contact first screen and control contrast in ${theme}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/contact?theme=${theme}`);
    for (const label of ['Your name', 'Email']) {
      const input = page.getByRole('textbox', { name: label, exact: true });
      const box = (await input.boundingBox())!;
      expect(box.y).toBeGreaterThan(56);
      expect(box.y + box.height).toBeLessThan(844);
      await expect(input).toHaveAccessibleName(label);
      expect(await input.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    }
    const measurements = await page.locator('.field-input').evaluateAll(inputs => {
      const lum = (color: string) => {
        const rgb = color.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
        return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
      };
      const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
      return inputs.map(input => {
        const style = getComputedStyle(input);
        const background = getComputedStyle(document.body).backgroundColor;
        const placeholder = getComputedStyle(input, '::placeholder');
        return { boundary: style.borderTopColor, placeholder: placeholder.color, opacity: placeholder.opacity, background,
          boundaryRatio: ratio(style.borderTopColor, background), placeholderRatio: ratio(placeholder.color, background) };
      });
    });
    await testInfo.attach('computed-contrast', { body: JSON.stringify(measurements, null, 2), contentType: 'application/json' });
    for (const result of measurements) {
      expect(result.boundaryRatio).toBeGreaterThanOrEqual(3);
      expect(result.placeholderRatio).toBeGreaterThanOrEqual(4.5);
      expect(result.opacity).toBe('1');
    }
  });
}

test('outbound hrefs update immediately after either theme toggle, before hover or focus', async ({ page }) => {
  await page.goto('/?theme=light');
  const outbound = page.locator('footer').getByRole('link', { name: 'Caskey Coding', exact: true });
  await expect(outbound).toHaveAttribute('href', /theme=light/);
  for (const theme of ['dark', 'light']) {
    await page.getByRole('button', { name: `Switch to ${theme} mode` }).click();
    await expect(outbound).toHaveAttribute('href', new RegExp(`theme=${theme}`));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  }
});
