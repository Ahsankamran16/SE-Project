// Reviewer pages end to end (TC-E2E-REV-*): real browser, real backend, fresh database.
import { test, expect } from '@playwright/test';
import { api, apiLogin, ensureUser, submittedApplication, uiLogin } from './helpers.js';

const row = (page, title) => page.getByRole('row').filter({ hasText: title });

test('TC-E2E-REV-01 reviewer logs in, sees the waiting queue, and a customer cannot open reviewer pages', async ({ page }) => {
  const title = `Queue check ${Date.now()}`;
  await submittedApplication(title);

  await uiLogin(page, 'reviewer@demo.com');
  await expect(page).toHaveURL(/\/reviewer$/);
  await expect(page.getByRole('heading', { name: 'Review queue' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Waiting/ })).toHaveAttribute('aria-selected', 'true');
  await expect(row(page, title)).toContainText('Waiting');
  await expect(row(page, title).getByRole('button', { name: 'Claim' })).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await uiLogin(page, 'customer@demo.com');
  await page.goto('/reviewer');
  await expect(page).toHaveURL(/\/customer$/);
});

test('TC-E2E-REV-02 claim, validate score, save, generate, release; customer can then read the report', async ({ page }) => {
  const title = `Full flow ${Date.now()}`;
  const id = await submittedApplication(title);
  page.on('dialog', (d) => d.accept());

  await uiLogin(page, 'reviewer@demo.com');
  await row(page, title).getByRole('button', { name: 'Claim' }).click();
  await expect(page).toHaveURL(new RegExp(`/reviewer/applications/${id}$`));
  await expect(page.getByText('In review', { exact: true })).toBeVisible();

  // review data is shown
  await expect(page.getByRole('cell', { name: 'E2E Customer' })).toBeVisible();
  await expect(page.getByText('Profile complete and valid')).toBeVisible();
  await expect(page.getByText('1 document: Passport')).toBeVisible();

  // score validation happens before any request
  const score = page.getByLabel('Score (0-100)');
  const save = page.getByRole('button', { name: 'Save assessment' });
  await save.click();
  await expect(page.getByText('Enter a score from 0 to 100.')).toBeVisible();
  await score.fill('150');
  await save.click();
  await expect(page.getByText('Enter a score from 0 to 100.')).toBeVisible();

  await score.fill('77.5');
  await page.getByLabel(/^Comments/).fill('Passport verified.');
  await page.getByLabel(/^Recommendation/).fill('Start with the top ranked pathway.');
  await save.click();
  await expect(page.getByText('Assessment saved.')).toBeVisible();
  await expect(page.getByText(/Last saved by Demo Reviewer/)).toBeVisible();

  // release is blocked until a report exists
  const release = page.getByRole('button', { name: 'Approve and release' });
  await expect(release).toBeDisabled();
  await page.getByRole('button', { name: 'Generate report' }).click();
  await expect(page.getByText(/draft, hidden from the customer/)).toBeVisible();
  await expect(page.locator('ol.places > li')).toHaveCount(3);

  await expect(release).toBeEnabled();
  await release.click();
  await expect(page.getByText('Report released to the customer.')).toBeVisible();
  await expect(page.getByText('Released', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Update assessment|Save assessment/ })).toHaveCount(0);
  await expect(score).toBeDisabled();

  // release gate opened for the customer, with the reviewer's score
  const customer = await apiLogin('customer@demo.com');
  const report = await api('GET', `/applications/${id}/report`, { token: customer });
  expect(report.status).toBe(200);
  expect(report.body.assessment.score).toBe(77.5);
  expect(report.body.report.content.top_places).toHaveLength(3);

  await page.goto('/reviewer?tab=done');
  await expect(row(page, title)).toContainText('Released');
  await expect(row(page, title)).toContainText('77.5');
});

test('TC-E2E-REV-03 reject needs a 10-character reason; customer sees the reason', async ({ page }) => {
  const title = `Reject flow ${Date.now()}`;
  const id = await submittedApplication(title);
  page.on('dialog', (d) => d.accept());

  await uiLogin(page, 'reviewer@demo.com');
  await page.goto(`/reviewer/applications/${id}`);
  await page.getByRole('button', { name: 'Reject application…' }).click();
  const reject = page.getByRole('button', { name: 'Reject', exact: true });
  await expect(reject).toBeDisabled();
  await page.getByLabel(/^Reason for the customer/).fill('too short');
  await expect(reject).toBeDisabled();
  await page.getByLabel(/^Reason for the customer/).fill('Bank statement is older than 3 months.');
  await reject.click();

  await expect(page.getByText('Application rejected. The customer can see your reason.')).toBeVisible();
  await expect(page.getByText('Rejected', { exact: true })).toBeVisible();
  await expect(page.getByText(/Reason given to the customer: Bank statement is older than 3 months\./)).toBeVisible();

  const customer = await apiLogin('customer@demo.com');
  const app = await api('GET', `/applications/${id}`, { token: customer });
  expect(app.body.application.status).toBe('rejected');
  expect(app.body.application.rejection_reason).toBe('Bank statement is older than 3 months.');
});

test('TC-E2E-REV-04 a second reviewer sees a claimed application read-only', async ({ page }) => {
  const title = `Claimed by other ${Date.now()}`;
  const id = await submittedApplication(title);
  const first = await apiLogin('reviewer@demo.com');
  await api('POST', `/applications/${id}/claim`, { token: first });
  await ensureUser('Second Reviewer', 'reviewer2@e2e.test', 'reviewer');

  await uiLogin(page, 'reviewer2@e2e.test');
  await expect(row(page, title)).toHaveCount(0); // not in waiting any more
  await page.goto(`/reviewer/applications/${id}`);
  await expect(page.getByText('Another reviewer is working on this application.', { exact: false })).toBeVisible();
  await expect(page.getByLabel('Score (0-100)')).toBeDisabled();
  await expect(page.getByRole('button', { name: /Save assessment|Generate report|Approve and release|Reject application/ })).toHaveCount(0);
});

test('TC-E2E-REV-05 unknown or draft application shows a clear message', async ({ page }) => {
  await uiLogin(page, 'reviewer@demo.com');
  await page.goto('/reviewer/applications/999999');
  await expect(page.getByRole('heading', { name: 'Application not available' })).toBeVisible();
  await expect(page.getByText('This application does not exist or is not open for review.')).toBeVisible();
  await page.getByRole('link', { name: 'Back to queue' }).click();
  await expect(page).toHaveURL(/\/reviewer$/);
});
