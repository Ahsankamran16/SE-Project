// Shared E2E helpers: create data through the API, log in through the UI.
import { createRequire } from 'node:module';
import { expect } from '@playwright/test';

const require = createRequire(import.meta.url);
export const { DEMO_PASSWORD } = require('../../backend/src/config/seed.js');
export const API = 'http://localhost:4100/api';

export const PROFILE = {
  full_name: 'E2E Customer', age: 30, nationality: 'Pakistan', current_country: 'Pakistan',
  education_level: 'master', years_experience: 5, occupation: 'Software Engineer',
  language_level: 'advanced', savings_usd: 18000,
};

async function call(method, url, { token, body, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + url, { method, headers, body: form || (body && JSON.stringify(body)) });
  return { status: res.status, body: await res.json().catch(() => null) };
}

export async function apiLogin(email, password = DEMO_PASSWORD) {
  return (await call('POST', '/auth/login', { body: { email, password } })).body.token;
}

export async function ensureUser(name, email, role) {
  const r = await call('POST', '/auth/signup', { body: { name, email, password: DEMO_PASSWORD, role } });
  if (r.status !== 201 && r.status !== 409) throw new Error(`signup failed: ${r.status}`);
  return apiLogin(email);
}

/** Customer creates, pays, uploads a passport and submits. Returns the application id. */
export async function submittedApplication(title) {
  const token = await apiLogin('customer@demo.com');
  const id = (await call('POST', '/applications', { token, body: { title, profile: PROFILE } })).body.application.id;
  await call('POST', `/applications/${id}/payment`, { token, body: { method: 'card', card_last4: '4242' } });
  const form = new FormData();
  form.append('doc_type', 'passport');
  form.append('file', new Blob(['%PDF-1.4 e2e'], { type: 'application/pdf' }), 'passport.pdf');
  await call('POST', `/applications/${id}/documents`, { token, form });
  const sub = await call('POST', `/applications/${id}/submit`, { token });
  if (sub.status !== 200) throw new Error(`submit failed: ${sub.status}`);
  return id;
}

export const api = call;

export async function uiLogin(page, email) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(DEMO_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
}
