import { expect, type Page } from '@playwright/test';

/** Dev test logins (seeded in the Designer-Wife-dev Supabase project). */
export const USERS = {
  neel: { email: 'neel.test@example.com', name: 'Neel (test)' },
  bhargavi: { email: 'bhargavi.test@example.com', name: 'Bhargavi (test)' },
} as const;

export async function signIn(page: Page, who: keyof typeof USERS) {
  const password = process.env.DEV_TEST_PASSWORD;
  if (!password) throw new Error('Set DEV_TEST_PASSWORD (GitHub secret) to run browser tests.');
  await page.goto('./');
  await page.getByPlaceholder('Email').fill(USERS[who].email);
  await page.getByPlaceholder('Password').fill(password);
  await page.getByText('Sign in', { exact: true }).click();
  // Signed in once the closet tab shows its tools.
  await expect(page.getByText('Add many')).toBeVisible();
}
