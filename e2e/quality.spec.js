import AxeBuilder from '@axe-core/playwright';
import { expect, noSidewaysScroll, openCommittee, startDemo, test } from './helpers.js';

// Measured without movement, so a half-faded colour is never mistaken for a real one.
test.use({ reducedMotion: 'reduce' });

async function check(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  await noSidewaysScroll(page);
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    test('public pages', async ({ page }) => {
      for (const path of ['/', '/login', '/register', '/check', '/join/unknown', '/unknown']) {
        await page.goto(path);
        await expect(page.locator('main h1').first()).toBeVisible();
        await check(page);
      }
    });

    test('pages of a committee', async ({ page }) => {
      await startDemo(page);
      await check(page);
      for (const name of ['Street 7 committee', 'Family committee', 'Office committee']) {
        await page.goto('/home');
        await openCommittee(page, name);
        await page.getByText('History').click();
        await expect(page.locator('.history li').first()).toBeVisible();
        await check(page);
      }
      await page.getByRole('button', { name: 'I have handed over the pot' }).click();
      await check(page);
      await page.keyboard.press('Escape');
      await page.getByRole('link', { name: 'See and check the draw' }).click();
      await expect(page.getByRole('heading', { name: 'This draw checks out' })).toBeVisible();
      await check(page);
      await page.goto('/new');
      await page.getByLabel('Number of people').fill('24');
      await check(page);
    });
  });
}

test('everything fits on a small phone in both languages', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startDemo(page);
  for (const language of ['English', 'Roman Urdu']) {
    for (const path of ['/home', '/new', '/check']) {
      await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      await noSidewaysScroll(page);
    }
    for (const index of [0, 1, 2]) {
      await page.goto('/home');
      await page.locator('.committee-card').nth(index).click();
      await expect(page.locator('.plate-summary')).toBeVisible();
      await noSidewaysScroll(page);
    }
    if (language === 'English') await page.getByRole('button', { name: 'Change the language to Roman Urdu' }).click();
  }
});

test('the security headers of vercel.json arrive with every page', async ({ page }) => {
  const response = await page.goto('/');
  const headers = response.headers();
  expect(headers['content-security-policy']).toContain("default-src 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
});
