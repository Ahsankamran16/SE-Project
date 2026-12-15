// Customer pages end to end (TC-E2E-CUST-*): real browser, real backend, fresh database.
// Customer steps use the UI; the reviewer's release steps use the API (the reviewer UI has its own spec).
import { test, expect } from '@playwright/test';
import { api, apiLogin } from './helpers.js';

test('TC-E2E-CUST-01 signup, apply, pay, upload, submit; customer sees no report until a reviewer releases it', async ({ page }) => {
  const email = `journey${Date.now()}@example.com`;

  await page.goto('/signup');
  await page.getByLabel('Full name').fill('Journey Customer');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill('Password123!');
  await page.getByLabel('Confirm password').fill('Password123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/customer$/);

  await page.goto('/customer/apply');
  await page.getByLabel('Title').fill('Journey application');
  await page.getByLabel('Full name').fill('Journey Customer');
  await page.getByLabel('Age', { exact: true }).fill('30');
  await page.getByLabel('Nationality').fill('Pakistan');
  await page.getByLabel('Current country').fill('Pakistan');
  await page.getByLabel('Education level').selectOption('master');
  await page.getByLabel('Language level').selectOption('advanced');
  await page.getByLabel('Occupation').fill('Software Engineer');
  await page.getByLabel('Years of experience').fill('6');
  await page.getByLabel('Savings (USD)').fill('20000');
  await page.getByRole('button', { name: 'Create application' }).click();
  await expect(page).toHaveURL(/\/customer\/applications\/\d+$/);
  const id = page.url().match(/applications\/(\d+)/)[1];

  await page.getByRole('link', { name: 'Pay now' }).click();
  await page.getByLabel(/last 4/i).fill('4242');
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page).toHaveURL(new RegExp(`/customer/applications/${id}$`));

  await page.locator('input[type=file]').setInputFiles({ name: 'passport.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 journey') });
  await page.getByRole('button', { name: /Upload/ }).click();
  await expect(page.getByText('passport.pdf')).toBeVisible();
  await page.getByRole('button', { name: 'Submit for review' }).click();
  await expect(page.getByText(/Submitted/i).first()).toBeVisible();

  // release gate in the real UI: no report yet
  await page.goto(`/customer/applications/${id}/report`);
  await expect(page.getByRole('heading', { name: 'Your relocation report' })).toHaveCount(0);

  const rv = await apiLogin('reviewer@demo.com');
  expect((await api('POST', `/applications/${id}/report/generate`, { token: rv })).status).toBe(201);
  expect((await api('PUT', `/applications/${id}/assessment`, { token: rv, body: { score: 81, comments: 'Looks good', recommendation: 'Proceed' } })).status).toBe(200);
  expect((await api('POST', `/applications/${id}/report/release`, { token: rv })).status).toBe(200);

  await page.goto(`/customer/applications/${id}/report`);
  await expect(page.getByRole('heading', { name: 'Your relocation report' })).toBeVisible();
  await expect(page.locator('.rank')).toHaveCount(3);
  await expect(page.getByText('Looks good')).toBeVisible();
});

test('TC-E2E-CUST-02 the navigation bar is readable (theme contrast)', async ({ page }) => {
  await page.goto('/login');
  const brand = page.locator('.topbar .brand');
  await expect(brand).toBeVisible();
  const [bg, fg] = await brand.evaluate((el) => [getComputedStyle(el.closest('.topbar')).backgroundColor, getComputedStyle(el).color]);
  expect(bg).toBe('rgb(27, 54, 93)'); // Deep Navy #1B365D
  expect(fg).toBe('rgb(255, 255, 255)');
});
