// Optional AI draft on the reviewer page (TC-E2E-AI-*). The e2e backend has no API key, so the template draft is used.
import { test, expect } from '@playwright/test';
import { submittedApplication, uiLogin, apiLogin, api } from './helpers.js';

test('TC-E2E-AI-01 reviewer drafts with AI: labelled draft appears; score and report stay untouched', async ({ page }) => {
  const title = `AI draft ${Date.now()}`;
  const id = await submittedApplication(title);
  await uiLogin(page, 'reviewer@demo.com');
  await page.goto(`/reviewer/applications/${id}`);
  await page.getByRole('button', { name: 'Claim' }).click();

  await page.getByRole('button', { name: 'Draft with AI' }).click();
  const panel = page.getByLabel('AI draft');
  await expect(panel.getByText(/DRAFT: AI-generated, needs human review/)).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'Summary' })).toBeVisible();
  await expect(panel.getByText('Built from the system template.')).toBeVisible();

  // the draft changed nothing: no score, no released report
  const rv = await apiLogin('reviewer@demo.com');
  const review = await api('GET', `/applications/${id}/review`, { token: rv });
  expect(review.body.assessment).toBeNull();
  expect(review.body.application.status).toBe('in_review');
  const customer = await apiLogin('customer@demo.com');
  expect((await api('GET', `/applications/${id}/report`, { token: customer })).status).toBe(403);
});
