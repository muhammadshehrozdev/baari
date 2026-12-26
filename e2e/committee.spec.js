import { readFile } from 'node:fs/promises';
import { expect, test, watch } from './helpers.js';

const PASSWORD = 'a long password';

async function fillAccount(page, name) {
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(`${name.toLowerCase()}-${Date.now()}-${Math.random()}@example.com`);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Create account' }).click();
}

test('three people run a committee from the invitation to the first pot', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const others = [];
  const newVisitor = async () => {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const visitor = await context.newPage();
    others.push(watch(visitor));
    return visitor;
  };

  // Ayesha starts a committee.
  await page.goto('/register');
  await fillAccount(page, 'Ayesha');
  await expect(page.getByText('You are not in a committee yet')).toBeVisible();
  await page.getByRole('link', { name: 'New committee' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Cousins');
  await page.getByLabel('Each person pays every month').fill('5000');
  await page.getByLabel('Number of people').fill('3');
  await expect(page.getByText('3 people pay Rs 5,000 each month')).toContainText('takes Rs 15,000');
  await page.getByRole('button', { name: 'Create committee' }).click();
  await expect(page.getByRole('heading', { name: 'Invite 2 more people' })).toBeVisible();
  const link = await page.locator('.code-line').textContent();
  const whatsApp = await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href');
  expect(decodeURIComponent(whatsApp)).toContain(link);

  // Bilal and Sana open the link, create an account and land back on the invitation.
  const people = { Ayesha: page };
  for (const name of ['Bilal', 'Sana']) {
    const visitor = await newVisitor();
    people[name] = visitor;
    await visitor.goto(link);
    await expect(visitor.getByRole('heading', { name: 'Cousins' })).toBeVisible();
    await visitor.getByRole('link', { name: 'Create account to join' }).click();
    await fillAccount(visitor, name);
    await visitor.getByRole('button', { name: 'Ask to join' }).click();
    await expect(visitor.getByText('Your request is sent')).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: `Approve: ${name}` }).click();
    await expect(page.getByRole('button', { name: `Approve: ${name}` })).toBeHidden();
    await visitor.reload();
    await expect(visitor.getByRole('heading', { level: 1, name: 'Cousins' })).toBeVisible();
  }

  // The draw.
  await page.getByRole('button', { name: 'Seal the draw' }).click();
  await expect(page.getByRole('button', { name: 'Open the draw' })).toBeDisabled();
  for (const [name, person] of Object.entries(people)) {
    await expect(person.getByRole('heading', { name: 'Add your number to the draw' })).toBeVisible({ timeout: 20_000 });
    if (name === 'Sana') await person.getByRole('button', { name: 'Pick one for me' }).click();
    else await person.getByLabel(/^Your number/).fill('786');
    await person.getByRole('button', { name: 'Add my number' }).click();
    await expect(person.getByRole('heading', { name: /^Your number is/ })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Open the draw' }).click();
  // Everybody sees it open without reloading.
  for (const person of Object.values(people)) {
    await expect(person.getByText('The draw is open!')).toBeVisible({ timeout: 10_000 });
  }

  // Sana checks the draw, saves the record, and a stranger checks it again.
  await people.Sana.getByRole('link', { name: 'See and check the draw' }).click();
  await expect(people.Sana.getByRole('heading', { name: 'This draw checks out' })).toBeVisible();
  await expect(people.Sana.getByText('The code is the one this device saw')).toBeVisible();
  const [download] = await Promise.all([
    people.Sana.waitForEvent('download'), people.Sana.getByRole('button', { name: 'Download the record' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('cousins-draw.json');
  const text = await readFile(await download.path(), 'utf8');
  const stranger = await newVisitor();
  await stranger.goto('/check');
  await stranger.getByLabel('Draw record').setInputFiles({ name: 'd.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(stranger.getByRole('heading', { name: 'This draw checks out' })).toBeVisible();
  const forged = JSON.parse(text);
  forged.order.reverse();
  await stranger.getByLabel('Draw record').setInputFiles({ name: 'd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(forged)) });
  await expect(stranger.getByRole('heading', { name: 'This draw does not add up' })).toBeVisible();

  // Bilal pays with a photo, it comes back, he sends it again.
  const { Bilal: bilal, Sana: sana } = people;
  await bilal.getByRole('button', { name: 'I have paid' }).click();
  await bilal.getByLabel(/^Photo of the receipt/).setInputFiles({
    name: 'receipt.png', mimeType: 'image/png', buffer: await bilal.screenshot(),
  });
  await bilal.getByRole('button', { name: 'Report payment' }).click();
  await expect(bilal.getByRole('heading', { name: /is being checked/ })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Receipt: Bilal' }).click();
  const photo = page.getByRole('img', { name: 'Photo of the receipt sent by Bilal' });
  await expect.poll(() => photo.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Send back: Bilal' }).click();
  await page.getByLabel('Reason').fill('Only half arrived');
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
  await expect(page.getByText('Reason: Only half arrived')).toBeVisible();
  await bilal.reload();
  await expect(bilal.getByText('sent your payment back: “Only half arrived”')).toBeVisible();
  await bilal.getByRole('button', { name: 'Report it again' }).click();
  await bilal.getByRole('button', { name: 'Report payment' }).click();
  await expect(bilal.getByRole('heading', { name: /is being checked/ })).toBeVisible();

  // Ayesha confirms it, writes down Sana's cash and her own share, and hands over the pot.
  await page.reload();
  await page.getByRole('button', { name: 'Money arrived: Bilal' }).click();
  await expect(page.getByRole('heading', { name: '1 of 3 payments are in' })).toBeVisible();
  await page.getByRole('button', { name: 'Write down payment: Sana' }).click();
  await page.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByRole('heading', { name: '2 of 3 payments are in' })).toBeVisible();
  await page.getByRole('button', { name: 'I have paid' }).click();
  await page.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByRole('heading', { name: '3 of 3 payments are in' })).toBeVisible();
  await page.getByRole('button', { name: 'I have handed over the pot' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  // Whoever has the first turn confirms the money; for Ayesha herself that is already done.
  for (const person of [bilal, sana]) {
    await person.goto('/home');
    await person.getByRole('link', { name: /^Cousins/ }).click();
    const confirm = person.getByRole('button', { name: 'Yes, I have all of it' });
    await expect(person.getByRole('heading', { name: 'Month 2', exact: true })).toBeVisible();
    if (await confirm.isVisible()) {
      await confirm.click();
      await expect(person.getByRole('heading', { name: 'You have had your turn' })).toBeVisible();
    }
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: /^Waiting for .* to confirm/ })).toBeHidden();
  await page.getByText('History').click();
  await expect(page.getByText('Ayesha opened the draw')).toBeVisible();
  await expect(page.getByText(/handed the pot of month 1 to/)).toBeVisible();
  expect(others.flat()).toEqual([]);
});

test('a wrong password, a taken email and a page behind the login', async ({ page }) => {
  await page.goto('/new');
  await expect(page).toHaveURL(/\/login\?next=%2Fnew$/);
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Password').fill('not the password');
  await page.locator('form').getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Email or password is wrong.');

  await page.goto('/register?next=%2Fnew');
  const email = `twice-${Date.now()}-${Math.random()}@example.com`;
  const register = async () => {
    await page.getByLabel('Your name').fill('Zain');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.locator('form').getByRole('button', { name: 'Create account' }).click();
  };
  await register();
  await expect(page.getByRole('heading', { name: 'New committee' })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'A committee where everyone can check the draw' })).toBeVisible();
  await page.goto('/register');
  await register();
  await expect(page.getByRole('alert')).toContainText('already an account with this email');
});

test('a link that does not exist is explained', async ({ page }) => {
  await page.goto('/join/nothing-here');
  await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
  await page.goto('/some/page');
  await expect(page.getByRole('heading', { name: 'This page does not exist' })).toBeVisible();
});
