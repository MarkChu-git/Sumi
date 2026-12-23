// What people do most: write, find it again, put it out, look around.

import { SECTIONS } from '../../src/client/route.ts';
import { expect, test, textOf } from './page.ts';

test('somebody comes in by the door', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Your name').fill('Ada');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(textOf(page)).toContainText('Inkstone is a writing app');
});

test('a finger comes in by the door at the first tap', async ({ browser, baseURL }) => {
  // Once a field is chosen the page makes room for a keyboard, and takes that back if none comes: not under the finger.
  const context = await browser.newContext({ baseURL, locale: 'en-US', viewport: { width: 393, height: 659 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto('/');
  const on = page.getByRole('button', { name: 'Continue' });
  await on.tap();
  const name = page.getByLabel('Your name');
  await name.waitFor();
  // The keyboard is waited for only so long. Here time stands still, however slow the machine is.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  await name.tap();
  await name.fill('Ada');
  await expect(page.locator('html')).toHaveAttribute('data-keys', '');
  const { x, y, width, height } = (await on.boundingBox())!;
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await page.clock.resume();
  await expect(textOf(page)).toContainText('Inkstone is a writing app');
  await context.close();
});

test('a post is written, kept, put out and read', async ({ inside: page }) => {
  await page.goto('/');
  await page.getByRole('main').waitFor();
  await page.keyboard.press('c');
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('A quiet title');
  await textOf(page).click();
  await page.keyboard.type('Some words. ');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.type('quote');
  await page.keyboard.press('Enter');
  await page.keyboard.type('And a quotation.');
  await expect(textOf(page).locator('blockquote')).toContainText('And a quotation.');
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  await page.reload();
  await expect(textOf(page)).toContainText('Some words.');

  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.getByRole('button', { name: 'Publish', exact: true }).last().click();
  await expect(page.locator('.head').getByRole('button', { name: 'Live' })).toBeVisible();
  await page.goto('/read');
  await page.getByRole('link', { name: 'A quiet title' }).first().click();
  await expect(page.locator('body')).toContainText('And a quotation.');
});

test('every kind of content opens', async ({ inside: page }) => {
  await page.goto('/published');
  await page.getByRole('main').getByRole('link', { name: 'One of Everything' }).first().click();
  await expect(textOf(page)).not.toBeEmpty();
  await expect(textOf(page).locator('table').first()).toBeAttached();
});

test('every page of the settings opens', async ({ inside: page }) => {
  for (const section of SECTIONS) {
    await page.goto(`/settings/${section}`);
    await expect(page.locator('.sets h1, .sets h2').first()).toBeVisible();
  }
});

test('every list opens', async ({ inside: page }) => {
  for (const at of ['/waiting', '/drafts', '/deferred', '/published', '/archived', '/tags', '/templates', '/trash', '/s/demo-notes']) {
    await page.goto(at);
    await expect(page.getByRole('main')).not.toBeEmpty();
  }
});

test('what stands beside a post opens', async ({ inside: page }) => {
  const head = page.locator('.head');
  const beside = [
    ['Share', page.getByRole('dialog', { name: 'Share' })],
    ['Speech', page.getByRole('complementary', { name: 'Speech' })],
    ['Show properties', page.getByRole('complementary', { name: 'Properties' })],
    ['Comments', page.getByRole('complementary', { name: 'Comments' })],
    ['Preview', page.locator('iframe[data-state=shown]')],
  ] as const;
  for (const [name, place] of beside) {
    await page.goto('/p/demo-start');
    await expect(textOf(page)).not.toBeEmpty();
    await head.getByRole('button', { name }).click();
    await expect(place).toBeVisible();
  }
});

test('a post begins as a template, and a part of it is kept and put in again', async ({ inside: page }) => {
  await page.goto('/');
  await page.getByRole('main').waitFor();
  await page.keyboard.press('c');
  await page.getByRole('button', { name: 'Template', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Homework' }).click();
  await expect(page.getByRole('textbox', { name: 'Title', exact: true })).toHaveValue('Homework');
  await expect(textOf(page)).toContainText('Question 1');
  await expect(textOf(page)).not.toContainText('{date}');
  // Nothing to begin any more.
  await expect(page.getByRole('button', { name: 'Template', exact: true })).toHaveCount(0);

  await textOf(page).getByRole('heading', { name: 'Question 2' }).click({ clickCount: 3 });
  await page.getByRole('button', { name: 'Save as snippet' }).click();
  await page.getByRole('textbox', { name: 'Name of the snippet' }).fill('Another question');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Snippet saved')).toBeVisible();
  await textOf(page).locator('p').last().click();
  await page.keyboard.type('/another');
  await page.getByRole('option', { name: 'Another question' }).click();
  await expect(textOf(page).getByRole('heading', { name: 'Question 2' })).toHaveCount(2);

  await page.goto('/templates');
  await expect(page.getByRole('main').getByRole('link')).toHaveText(['Field note, {date}', 'Another question', 'How it was measured', 'Sign-off']);
  await page.goto('/drafts');
  await expect(page.getByRole('main').getByRole('link', { name: 'Homework' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Another question' })).toHaveCount(0);
});

test('a post is kept as a template to begin others as', async ({ inside: page }) => {
  await page.goto('/p/demo-ready');
  await page.locator('.head').getByRole('button', { name: 'More' }).click();
  await page.getByRole('menuitem', { name: 'Save as template' }).click();
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText('are filled in when used')).toBeVisible();
  await expect(page.locator('.head').getByRole('button', { name: 'Publish' })).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 393, height: 760 }, hasTouch: true, isMobile: true });
  test('a post opens and can be written in', async ({ inside: page }) => {
    await textOf(page).locator('p').first().tap();
    await page.keyboard.type('Hello. ');
    await expect(textOf(page)).toContainText('Hello.');
  });
});

test('the line under a cover is one text, whose picture it is included', async ({ inside: page }) => {
  await page.goto('/p/demo-asked');
  const line = page.getByRole('textbox', { name: 'Cover caption' });
  await expect(line).toHaveText('Photo by Tobias Reich / Unsplash');
  await line.focus();
  await page.keyboard.press('Home');
  await page.keyboard.type('A quiet street · ');
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  await page.reload();
  await expect(line).toHaveText('A quiet street · Photo by Tobias Reich / Unsplash');
  await expect(line.getByRole('link')).toHaveCount(2);
  await line.focus();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await expect(line).toHaveText('');
  // Taken out, it stays out.
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();
  await page.reload();
  await expect(line).toHaveText('');
});
