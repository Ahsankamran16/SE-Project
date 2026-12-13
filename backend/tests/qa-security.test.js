// QA exploratory and security checks (T-E5). Test IDs match test-results.md section 2.
// Cases marked { todo: 'DEF-xx' } describe the REQUIRED behaviour for an open defect. They run and
// report, but do not fail the suite until the owner fixes the defect; then they pass and the todo is removed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { startServer, submittedApplication, FULL_PROFILE } = require('./helpers');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

const customerId = () => ctx.db.prepare(`SELECT id FROM users WHERE email='customer@demo.com'`).get().id;

// ---------- Passing security checks ----------

test('TC-SEC-01 forged, unsigned ("alg: none") and expired tokens are rejected', async () => {
  const none = jwt.sign({ sub: customerId(), role: 'business_owner' }, '', { algorithm: 'none' });
  const forged = jwt.sign({ sub: customerId(), role: 'business_owner' }, 'not-the-secret');
  const expired = jwt.sign({ sub: customerId(), role: 'customer' }, 'test-secret', { expiresIn: -10 });
  for (const token of [none, forged, expired, 'garbage']) {
    assert.equal((await ctx.api('GET', '/auth/me', { token })).status, 401);
  }
  const bare = await fetch(`${ctx.baseUrl}/auth/me`, { headers: { Authorization: 'Bearer' } });
  assert.equal(bare.status, 401);
});

test('TC-SEC-02 the role comes from the database, not from the token claim', async () => {
  const lie = jwt.sign({ sub: customerId(), role: 'business_owner' }, 'test-secret');
  const d = await ctx.api('GET', '/dashboard', { token: lie });
  assert.equal(d.body.role, 'customer');
  assert.equal((await ctx.api('GET', '/reviewer/queue', { token: lie })).status, 403);
});

test('TC-SEC-03 status filter is not open to SQL injection', async () => {
  const r = await ctx.api('GET', `/applications?status=${encodeURIComponent("' OR 1=1 --")}`, { token: ctx.tokens.customer });
  assert.ok(r.status === 200 || r.status === 400);
  if (r.status === 200) assert.equal(r.body.applications.length, 0);
  assert.equal(ctx.db.prepare('SELECT COUNT(*) c FROM users').get().c > 0, true);
});

test('TC-SEC-04 uploaded file names cannot traverse folders; stored name is random', async () => {
  const id = (await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Traversal', profile: FULL_PROFILE } })).body.application.id;
  const f = new FormData();
  f.append('doc_type', 'passport');
  f.append('file', new Blob(['%PDF-1.4 x'], { type: 'application/pdf' }), '../../evil.pdf');
  const r = await ctx.api('POST', `/applications/${id}/documents`, { token: ctx.tokens.customer, form: f });
  assert.equal(r.status, 201);
  assert.equal(r.body.document.original_name, 'evil.pdf');
  const stored = ctx.db.prepare('SELECT stored_name FROM documents WHERE id = ?').get(r.body.document.id).stored_name;
  assert.match(stored, /^[0-9a-f-]{36}\.pdf$/);
  assert.ok(fs.existsSync(path.join(ctx.uploadDir, stored)));
});

test('TC-SEC-05 payment amount is set by the server, not the client', async () => {
  const id = (await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Pay tamper', profile: {} } })).body.application.id;
  const r = await ctx.api('POST', `/applications/${id}/payment`, { token: ctx.tokens.customer, body: { method: 'wallet', amount_cents: 1, currency: 'PKR' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.payment.amount_cents, ctx.config.assessmentFeeCents);
  assert.equal(r.body.payment.currency, ctx.config.currency);
});

test('TC-SEC-06 customer never receives the reviewer assessment through the application endpoint', async () => {
  const { id } = await submittedApplication(ctx);
  await ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.reviewer, body: { score: 66, comments: 'internal note' } });
  const r = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.customer });
  assert.equal(r.body.assessment, undefined);
  assert.equal(r.text.includes('internal note'), false);
});

test('TC-SEC-07 owner can read but cannot act as a reviewer', async () => {
  const { id } = await submittedApplication(ctx);
  assert.equal((await ctx.api('GET', `/applications/${id}/documents`, { token: ctx.tokens.owner })).status, 200);
  assert.equal((await ctx.api('POST', `/applications/${id}/claim`, { token: ctx.tokens.owner })).status, 403);
  assert.equal((await ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.owner, body: { score: 1 } })).status, 403);
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.owner })).status, 403);
});

test('TC-SEC-08 password hashes never appear in API responses', async () => {
  const me = await ctx.api('GET', '/auth/me', { token: ctx.tokens.reviewer });
  const { id } = await submittedApplication(ctx);
  const app = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.reviewer });
  for (const r of [me, app]) assert.equal(/password|\$2[aby]\$/.test(r.text), false);
});

// ---------- Open defects (required behaviour; todo until fixed) ----------

test('TC-SEC-09 public signup cannot create reviewer or owner accounts by default (FR-AUTH-05)', { todo: 'DEF-04' }, () => {
  const { loadConfig } = require('../src/config/env');
  const saved = process.env.ALLOW_ROLE_SIGNUP;
  delete process.env.ALLOW_ROLE_SIGNUP;
  try {
    assert.equal(loadConfig().allowRoleSignup, false, 'default must be false');
  } finally {
    if (saved !== undefined) process.env.ALLOW_ROLE_SIGNUP = saved;
  }
  const example = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8');
  assert.match(example, /^ALLOW_ROLE_SIGNUP=false/m, '.env.example must ship with false');
});

test('TC-SEC-10 a request body over 1 MB returns 413, not 500', { todo: 'DEF-05' }, async () => {
  const r = await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'x'.repeat(2 * 1024 * 1024), profile: {} } });
  assert.equal(r.status, 413);
});

test('TC-SEC-11 text fields have a maximum length', { todo: 'DEF-06' }, async () => {
  const title = await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'x'.repeat(100000), profile: {} } });
  assert.equal(title.status, 400, 'title of 100,000 characters');
  const name = await ctx.api('POST', '/auth/signup', { body: { name: 'n'.repeat(10000), email: 'longname@example.com', password: 'longpassword' } });
  assert.equal(name.status, 400, 'name of 10,000 characters');
  const keys = await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Unknown keys', profile: { not_a_field: 'x'.repeat(50000) } } });
  assert.equal(keys.status, 400, 'unknown profile fields');
});

test('TC-SEC-12 an unknown status filter is rejected', { todo: 'DEF-07' }, async () => {
  assert.equal((await ctx.api('GET', '/applications?status=bogus', { token: ctx.tokens.customer })).status, 400);
});

test('TC-SEC-13 uploaded file content must match its declared type', { todo: 'DEF-08' }, async () => {
  const id = (await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Fake PDF', profile: {} } })).body.application.id;
  const f = new FormData();
  f.append('doc_type', 'passport');
  f.append('file', new Blob(['MZ this is not a PDF'], { type: 'application/pdf' }), 'evil.pdf');
  assert.equal((await ctx.api('POST', `/applications/${id}/documents`, { token: ctx.tokens.customer, form: f })).status, 400);
});

test('TC-SEC-14 passwords longer than 72 bytes are rejected (bcrypt ignores the rest)', { todo: 'DEF-09' }, async () => {
  const base = 'a'.repeat(72);
  const r = await ctx.api('POST', '/auth/signup', { body: { name: 'Long Pass', email: 'longpass@example.com', password: `${base}SECRET` } });
  assert.equal(r.status, 400);
});

test('TC-SEC-15 repeated failed logins are rate limited', { todo: 'DEF-10' }, async () => {
  const statuses = new Set();
  for (let i = 0; i < 30; i++) statuses.add((await ctx.api('POST', '/auth/login', { body: { email: 'reviewer@demo.com', password: `wrong-${i}` } })).status);
  assert.ok(statuses.has(429), `statuses seen: ${[...statuses].join(',')}`);
});

test('TC-SEC-16 responses carry basic security headers', { todo: 'DEF-11' }, async () => {
  const r = await fetch(`${ctx.baseUrl}/health`);
  assert.equal(r.headers.get('x-powered-by'), null);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});
