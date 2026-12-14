// Tests for the fixes to DEF-04, DEF-07, DEF-08, DEF-09, DEF-10 and the owner-created staff accounts.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, FULL_PROFILE } = require('./helpers');
const { createLoginLimiter } = require('../src/middleware/loginLimiter');

let ctx;
test.before(async () => { ctx = await startServer({ allowRoleSignup: false }); });
test.after(() => ctx.close());

const staffBody = (over = {}) => ({ name: 'New Reviewer', email: 'newrev@example.com', password: 'longpassword', role: 'reviewer', ...over });

test('DEF-04: with role signup off, signup as reviewer/owner is refused and customer still works', async () => {
  for (const role of ['reviewer', 'business_owner']) {
    const r = await ctx.api('POST', '/auth/signup', { body: staffBody({ email: `${role}@example.com`, role }) });
    assert.equal(r.status, 403);
  }
  assert.equal((await ctx.api('POST', '/auth/signup', { body: staffBody({ email: 'cust@example.com', role: undefined }) })).status, 201);
});

test('owner creates a reviewer who can then log in and use reviewer endpoints', async () => {
  const r = await ctx.api('POST', '/users', { token: ctx.tokens.owner, body: staffBody() });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'reviewer');
  assert.equal(r.body.token, undefined);
  assert.equal(r.text.includes('password'), false);
  const login = await ctx.api('POST', '/auth/login', { body: { email: 'newrev@example.com', password: 'longpassword' } });
  assert.equal(login.status, 200);
  assert.equal((await ctx.api('GET', '/reviewer/queue', { token: login.body.token })).status, 200);
});

test('staff creation: only the owner, only staff roles, validated, no duplicates', async () => {
  assert.equal((await ctx.api('POST', '/users', { token: ctx.tokens.customer, body: staffBody({ email: 'a@example.com' }) })).status, 403);
  assert.equal((await ctx.api('POST', '/users', { token: ctx.tokens.reviewer, body: staffBody({ email: 'b@example.com' }) })).status, 403);
  assert.equal((await ctx.api('POST', '/users', { body: staffBody({ email: 'c@example.com' }) })).status, 401);
  const cust = await ctx.api('POST', '/users', { token: ctx.tokens.owner, body: staffBody({ email: 'd@example.com', role: 'customer' }) });
  assert.equal(cust.status, 400);
  assert.equal((await ctx.api('POST', '/users', { token: ctx.tokens.owner, body: { name: 'x' } })).status, 400);
  assert.equal((await ctx.api('POST', '/users', { token: ctx.tokens.owner, body: staffBody({ email: 'reviewer@demo.com' }) })).status, 409);
});

test('DEF-09: a 72-byte password works, 73 bytes is refused (also multi-byte characters), login refuses it too', async () => {
  const ok = await ctx.api('POST', '/auth/signup', { body: { name: 'Max Pass', email: 'max@example.com', password: 'a'.repeat(72) } });
  assert.equal(ok.status, 201);
  assert.equal((await ctx.api('POST', '/auth/signup', { body: { name: 'Over Pass', email: 'over@example.com', password: 'a'.repeat(73) } })).status, 400);
  // 40 two-byte characters = 80 bytes but only 40 characters
  assert.equal((await ctx.api('POST', '/auth/signup', { body: { name: 'Wide Pass', email: 'wide@example.com', password: 'é'.repeat(40) } })).status, 400);
  // same first 72 chars + extra must not log in
  const login = await ctx.api('POST', '/auth/login', { body: { email: 'max@example.com', password: `${'a'.repeat(72)}EXTRA` } });
  assert.equal(login.status, 401);
});

test('DEF-07: valid status filters work, invalid ones return 400', async () => {
  const t = ctx.tokens.customer;
  assert.equal((await ctx.api('GET', '/applications?status=draft', { token: t })).status, 200);
  const bad = await ctx.api('GET', '/applications?status=bogus', { token: t });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.details[0].field, 'status');
});

test('DEF-08: real PNG and JPEG are accepted; a PNG declared as PDF is refused; nothing is left on disk', async () => {
  const fs = require('fs');
  const t = ctx.tokens.customer;
  const id = (await ctx.api('POST', '/applications', { token: t, body: { title: 'Signatures', profile: FULL_PROFILE } })).body.application.id;
  const send = async (bytes, type, name) => {
    const f = new FormData();
    f.append('doc_type', 'other');
    f.append('file', new Blob([bytes], { type }), name);
    return ctx.api('POST', `/applications/${id}/documents`, { token: t, form: f });
  };
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
  const before = fs.readdirSync(ctx.uploadDir).length;
  assert.equal((await send(png, 'image/png', 'scan.png')).status, 201);
  assert.equal((await send(jpg, 'image/jpeg', 'photo.jpg')).status, 201);
  assert.equal(fs.readdirSync(ctx.uploadDir).length, before + 2);
  assert.equal((await send(png, 'application/pdf', 'fake.pdf')).status, 400);
  assert.equal((await send(Buffer.alloc(0), 'application/pdf', 'empty.pdf')).status, 400);
  assert.equal(fs.readdirSync(ctx.uploadDir).length, before + 2, 'rejected files must be deleted');
});

test('DEF-10: 5 wrong passwords lock that account+IP with 429 and Retry-After; other accounts are unaffected', async () => {
  const wrong = (email) => ctx.api('POST', '/auth/login', { body: { email, password: 'wrong-password' } });
  for (let i = 0; i < 5; i++) assert.equal((await wrong('customer@demo.com')).status, 401);
  const locked = await wrong('customer@demo.com');
  assert.equal(locked.status, 429);
  assert.ok(Number(locked.headers.get('retry-after')) > 0);
  // even the right password is refused while locked
  assert.equal((await ctx.api('POST', '/auth/login', { body: { email: 'customer@demo.com', password: 'Password123!' } })).status, 429);
  assert.equal((await wrong('owner@demo.com')).status, 401);
});

test('login limiter: window expiry, success clears the counter, per-IP cap', () => {
  let t = 0;
  const lim = createLoginLimiter({ windowMs: 1000, maxPerAccount: 3, maxPerIp: 5, now: () => t });
  const req = (email, ip = '1.1.1.1') => ({ ip, body: { email } });
  const res = { set() {} };
  const blocked = (r) => { try { lim.check(r, res, () => {}); return false; } catch (e) { return e.status === 429; } };

  for (let i = 0; i < 2; i++) lim.fail(req('a@x.com'));
  assert.equal(blocked(req('a@x.com')), false);
  lim.succeed(req('a@x.com'));
  for (let i = 0; i < 2; i++) lim.fail(req('a@x.com'));
  assert.equal(blocked(req('a@x.com')), false, 'success reset the account counter');
  lim.fail(req('a@x.com'));
  assert.equal(blocked(req('a@x.com')), true);
  t = 1500;
  assert.equal(blocked(req('a@x.com')), false, 'lock expires after the window');

  t = 3000;
  for (let i = 0; i < 5; i++) lim.fail(req(`user${i}@x.com`));
  assert.equal(blocked(req('fresh@x.com')), true, 'per-IP cap blocks new accounts from the same IP');
  assert.equal(blocked(req('fresh@x.com', '2.2.2.2')), false, 'another IP is unaffected');
});
