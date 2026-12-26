import { expect, openCommittee, startDemo, test } from './helpers.js';

test('a visitor pays as a member, then confirms it as the organizer', async ({ page }) => {
  await startDemo(page, 'member');
  await openCommittee(page, 'Office committee');
  await page.getByRole('button', { name: 'I have paid' }).click();
  await page.getByRole('button', { name: 'Report payment' }).click();
  await expect(page.getByRole('heading', { name: 'Your payment for month 4 is being checked' })).toBeVisible();

  await page.getByLabel('Demo: you are').selectOption({ label: 'Ayesha Khan (organizer)' });
  await page.getByRole('button', { name: 'Money arrived: Bilal Ahmed' }).click();
  await expect(page.getByRole('heading', { name: '4 of 8 payments are in' })).toBeVisible();

  // The pot can go out early, but not by accident.
  await page.getByRole('button', { name: 'I have handed over the pot' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('checkbox', { name: /^4 payments \(Rs 40,000\) are not confirmed yet/ }).check();
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeHidden();
});

test('a visitor opens a draw alone', async ({ page }) => {
  await startDemo(page);
  await openCommittee(page, 'Family committee');
  await page.getByLabel(/^Your number/).fill('786');
  await page.getByRole('button', { name: 'Add my number' }).click();
  await page.getByRole('button', { name: 'Open the draw' }).click();
  await expect(page.getByText('The draw is open!')).toBeVisible();
  await page.getByRole('link', { name: 'See and check the draw' }).click();
  await expect(page.getByRole('heading', { name: 'This draw checks out' })).toBeVisible();
});

test('switching to a person outside the committee goes back home', async ({ page }) => {
  await startDemo(page);
  await openCommittee(page, 'Family committee');
  await page.getByLabel('Demo: you are').selectOption({ label: 'Usman Tariq' });
  await expect(page.getByRole('heading', { name: 'Salaam, Usman' })).toBeVisible();
});

test('language and dark mode stay after a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Change the language to Roman Urdu' }).click();
  await page.getByRole('button', { name: 'Dark mode karein' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Aisi committee jis ka draw har koi check kar sake' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur-Latn');
});

test('the draw on the front page reacts to a changed number', async ({ page }) => {
  await page.goto('/');
  const turns = page.locator('.tryout ol');
  await expect(turns.getByRole('listitem')).toHaveCount(5);
  const before = await turns.innerText();
  const seen = new Set([before]);
  for (const number of ['1', '2', '3']) {
    await page.locator('.tryout').getByLabel('Sana').fill(number);
    await page.waitForTimeout(100);
    seen.add(await turns.innerText());
  }
  expect(seen.size).toBeGreaterThan(1);
});
