// A page that must not break: whatever goes wrong in it while a test runs fails that test.

import { expect, test as base, type Page } from '@playwright/test';

export { expect };
export const test = base.extend<{ inside: Page }>({
  page: async ({ page }, use) => {
    const wrong: string[] = [];
    page.on('pageerror', (error) => wrong.push(error.message));
    // React says here what broke a part of the page. An address that is not there is for the test to notice.
    page.on('console', (said) => { if (said.type() === 'error' && !said.text().startsWith('Failed to load resource')) wrong.push(said.text()); });
    await use(page);
    expect(wrong).toEqual([]);
  },
  /** In the app, with a copy of the demo of one's own. */
  inside: async ({ page }, use) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('Your name').fill('Ada');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('textbox', { name: 'Text', exact: true })).toContainText('Inkstone is a writing app');
    await use(page);
  },
});

/** The text that can be written in. */
export const textOf = (page: Page) => page.getByRole('textbox', { name: 'Text', exact: true });
