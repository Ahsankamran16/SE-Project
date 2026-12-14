const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadConfig } = require('../src/config/env');
const { openDb } = require('../src/config/db');
const { seedDefaults, DEMO_PASSWORD } = require('../src/config/seed');
const { createApp } = require('../src/app');

const FULL_PROFILE = {
  full_name: 'Test Customer', age: 28, nationality: 'Pakistan', current_country: 'Pakistan',
  education_level: 'bachelor', years_experience: 4, occupation: 'Software Engineer',
  language_level: 'advanced', savings_usd: 15000,
};

async function startServer(overrides = {}) {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'se-uploads-'));
  const config = loadConfig({ dbPath: ':memory:', uploadDir, jwtSecret: 'test-secret', seedDemo: true, allowRoleSignup: true, ...overrides });
  const db = openDb(config.dbPath);
  seedDefaults(db, config);
  const server = createApp({ db, config }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function api(method, url, { token, body, form } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + url, { method, headers, body: payload });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* binary or empty */ }
    return { status: res.status, body: json, text, headers: res.headers };
  }
  const login = async (email) => (await api('POST', '/auth/login', { body: { email, password: DEMO_PASSWORD } })).body.token;
  const tokens = {
    customer: await login('customer@demo.com'),
    reviewer: await login('reviewer@demo.com'),
    owner: await login('owner@demo.com'),
  };
  const pdfForm = (docType = 'passport') => {
    const f = new FormData();
    f.append('doc_type', docType);
    f.append('file', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'passport.pdf');
    return f;
  };
  const close = () => new Promise((r) => server.close(r));
  return { api, db, config, tokens, pdfForm, close, uploadDir, baseUrl: base };
}

/** Create an application and take it all the way to "submitted". */
async function submittedApplication(ctx, profile = FULL_PROFILE, token = ctx.tokens.customer) {
  const created = await ctx.api('POST', '/applications', { token, body: { title: 'My relocation', profile } });
  const id = created.body.application.id;
  await ctx.api('POST', `/applications/${id}/payment`, { token, body: { method: 'card', card_last4: '4242' } });
  await ctx.api('POST', `/applications/${id}/documents`, { token, form: ctx.pdfForm() });
  const sub = await ctx.api('POST', `/applications/${id}/submit`, { token });
  return { id, submit: sub };
}

module.exports = { startServer, submittedApplication, FULL_PROFILE };
