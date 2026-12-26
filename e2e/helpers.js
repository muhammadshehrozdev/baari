import { test as base, expect } from '@playwright/test';

// Any error in the browser console fails the test, a blocked script or font included. A failed
// request is not a mistake by itself: some tests ask for things they may not have.
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems = watch(page);
    await use(page);
    expect(problems).toEqual([]);
  },
});

export function watch(page) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) problems.push(message.text());
  });
  return problems;
}

export async function startDemo(page, role = 'organizer') {
  await page.goto('/');
  await page.getByRole('button', { name: role === 'organizer' ? 'Try it as an organizer' : 'Try it as a member' }).click();
  await expect(page.getByRole('heading', { name: /^Salaam/ })).toBeVisible();
}

export const openCommittee = async (page, name) => {
  await page.getByRole('link', { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
};

export const noSidewaysScroll = async (page) => {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra).toBe(0);
};

export { expect };
