// Business Owner pages end to end (TC-E2E-OWN-*): dashboard, score configuration, staff accounts.
import { test, expect } from '@playwright/test';
import { api, apiLogin, submittedApplication, uiLogin } from './helpers.js';

test('TC-E2E-OWN-01 owner sees the dashboard, customers and reviewers cannot open owner pages', async ({ page }) => {
  await submittedApplication(`Owner dashboard ${Date.now()}`);
  await uiLogin(page, 'owner@demo.com');
  await expect(page).toHaveURL(/\/owner$/);
  await expect(page.getByRole('heading', { name: 'Business dashboard' })).toBeVisible();
  await expect(page.locator('.stat').filter({ hasText: 'In process' })).toBeVisible();
  await expect(page.locator('.stat').filter({ hasText: 'Revenue' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Applications by status' })).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await uiLogin(page, 'customer@demo.com');
  await page.goto('/owner/score-config');
  await expect(page).toHaveURL(/\/customer$/);
  await page.getByRole('button', { name: 'Log out' }).click();
  await uiLogin(page, 'reviewer@demo.com');
  await page.goto('/owner');
  await expect(page).toHaveURL(/\/reviewer$/);
});

test('TC-E2E-OWN-02 owner changes weights; invalid input is explained; new weights are used for the next report', async ({ page }) => {
  await uiLogin(page, 'owner@demo.com');
  await page.getByRole('link', { name: 'Score configuration' }).first().click();
  await expect(page.getByRole('heading', { name: 'Score configuration' })).toBeVisible();

  // invalid: negative weight
  const weight = page.getByLabel('Weight for Age');
  await weight.fill('-5');
  await page.getByRole('button', { name: 'Save weights' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // valid change
  await weight.fill('60');
  await page.getByRole('button', { name: 'Save weights' }).click();
  await expect(page.getByText('Weights saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Weight for Age')).toHaveValue('60');

  // the saved weight is what the next generated report uses
  const id = await submittedApplication(`Weights check ${Date.now()}`);
  const rv = await apiLogin('reviewer@demo.com');
  const gen = await api('POST', `/applications/${id}/report/generate`, { token: rv });
  const age = gen.body.report.content.scoring_basis.find((c) => c.key === 'age');
  expect(age.weight).toBe(60);
});

test('TC-E2E-OWN-03 owner adds, edits and switches off a pathway', async ({ page }) => {
  const country = `Testland ${Date.now() % 100000}`;
  await uiLogin(page, 'owner@demo.com');
  await page.goto('/owner/score-config');

  await page.getByRole('button', { name: 'Add pathway' }).click();
  await page.getByLabel('Country').fill(country);
  await page.getByLabel('Pathway name').fill('Test Skilled Visa');
  await page.getByLabel('Occupations in demand').fill('tester, engineer');
  await page.getByRole('button', { name: 'Add pathway' }).last().click();
  await expect(page.getByText(`Added ${country}`)).toBeVisible();

  await page.getByRole('button', { name: `Edit ${country}: Test Skilled Visa` }).click();
  await page.getByLabel('Funds needed (USD)').fill('1234');
  await page.getByRole('button', { name: 'Save pathway' }).click();
  await expect(page.getByText(`Saved ${country}`)).toBeVisible();

  const toggle = page.getByLabel(`Score ${country}: Test Skilled Visa`);
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(toggle).not.toBeChecked();
});

test('TC-E2E-OWN-04 owner creates a reviewer account who can then log in', async ({ page }) => {
  const email = `newreviewer${Date.now()}@example.com`;
  await uiLogin(page, 'owner@demo.com');
  await page.goto('/owner/staff');
  await page.getByLabel('Full name').fill('New Reviewer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Temporary password').fill('Password123!');
  await page.getByLabel('Role').selectOption('reviewer');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(`Created reviewer account for New Reviewer (${email})`)).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await uiLogin(page, email);
  await expect(page).toHaveURL(/\/reviewer$/);
});
