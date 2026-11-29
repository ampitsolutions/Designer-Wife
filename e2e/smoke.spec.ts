import { expect, test } from '@playwright/test';
import { signIn, USERS } from './helpers';

// Seed data (dev): each test user has 5 items. Bhargavi shares with Neel as VIEW; Neel shares with Bhargavi as EDIT.

test('sign in and see my closet', async ({ page }) => {
  await signIn(page, 'neel');
  await expect(page.getByText('Navy linen shirt').first()).toBeVisible();
  await expect(page.getByText('Emerald silk saree')).toHaveCount(0); // not mine
});

test('view-only shared closet: can browse, cannot edit', async ({ page }) => {
  await signIn(page, 'neel');
  await page.getByText(`${USERS.bhargavi.name}'s closet`).click();
  await expect(page.getByText('Emerald silk saree').first()).toBeVisible();
  await expect(page.getByText(/View only/)).toBeVisible();
  await expect(page.getByText('Add many')).toHaveCount(0);
  await expect(page.getByLabel('Add')).toHaveCount(0);

  await page.getByText('Emerald silk saree').first().click();
  await expect(page.getByText(/view only/)).toBeVisible();
  await expect(page.getByText('Save', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Delete', { exact: true })).toHaveCount(0);
});

test('edit-shared closet: can add', async ({ page }) => {
  await signIn(page, 'bhargavi');
  await page.getByText(`${USERS.neel.name}'s closet`).click();
  await expect(page.getByText('Navy linen shirt').first()).toBeVisible();
  await expect(page.getByText('Add many')).toBeVisible();
  await expect(page.getByLabel('Add')).toBeVisible();
});

test('settings shows sharing levels', async ({ page }) => {
  await signIn(page, 'neel');
  await page.goto('./settings');
  await expect(page.getByText('Share my closet')).toBeVisible();
  for (const label of ['Off', 'View', 'Edit']) await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Closets shared with me')).toBeVisible();
  await expect(page.getByText('View only', { exact: true })).toBeVisible(); // Bhargavi's closet
});

test('add many opens the photo picker on the website', async ({ page }) => {
  await signIn(page, 'neel');
  await page.getByText('Add many').click();
  const choose = page.getByText('Choose photos');
  await expect(choose).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), choose.click()]);
  expect(chooser.isMultiple()).toBe(true);
});
