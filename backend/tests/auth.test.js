const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

test('signup creates a customer by default and returns a token', async () => {
  const r = await ctx.api('POST', '/auth/signup', { body: { name: 'Sara Khan', email: 'Sara@Example.com', password: 'longpassword' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'customer');
  assert.equal(r.body.user.email, 'sara@example.com');
  assert.ok(r.body.token);
  assert.equal(r.body.user.password_hash, undefined);
});

test('signup rejects duplicate email (case-insensitive)', async () => {
  const r = await ctx.api('POST', '/auth/signup', { body: { name: 'Sara Again', email: 'SARA@example.com', password: 'longpassword' } });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'EMAIL_TAKEN');
});

test('signup validates name, email, password and role', async () => {
  const r = await ctx.api('POST', '/auth/signup', { body: { name: 'A', email: 'nope', password: 'short', role: 'admin' } });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.error.details.map((d) => d.field).sort(), ['email', 'name', 'password', 'role']);
});

test('signup can create reviewer and business_owner when ALLOW_ROLE_SIGNUP is on', async () => {
  const r = await ctx.api('POST', '/auth/signup', { body: { name: 'Rev One', email: 'rev1@example.com', password: 'longpassword', role: 'reviewer' } });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'reviewer');
});

test('login succeeds and /auth/me returns the user', async () => {
  const r = await ctx.api('POST', '/auth/login', { body: { email: 'customer@demo.com', password: 'Password123!' } });
  assert.equal(r.status, 200);
  const me = await ctx.api('GET', '/auth/me', { token: r.body.token });
  assert.equal(me.body.user.email, 'customer@demo.com');
  assert.equal(me.body.user.role, 'customer');
});

test('login fails with the same message for wrong password and unknown email', async () => {
  const a = await ctx.api('POST', '/auth/login', { body: { email: 'customer@demo.com', password: 'wrong-password' } });
  const b = await ctx.api('POST', '/auth/login', { body: { email: 'ghost@example.com', password: 'whatever123' } });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.equal(a.body.error.message, b.body.error.message);
});

test('protected routes reject missing and invalid tokens', async () => {
  assert.equal((await ctx.api('GET', '/auth/me')).status, 401);
  assert.equal((await ctx.api('GET', '/auth/me', { token: 'garbage' })).status, 401);
});

test('role guard: customer cannot use reviewer endpoints', async () => {
  const r = await ctx.api('POST', '/applications/1/report/generate', { token: ctx.tokens.customer });
  assert.equal(r.status, 403);
});

test('role signup is blocked when ALLOW_ROLE_SIGNUP is off', async () => {
  const strict = await startServer({ allowRoleSignup: false });
  try {
    const r = await strict.api('POST', '/auth/signup', { body: { name: 'Eve Owner', email: 'eve@example.com', password: 'longpassword', role: 'business_owner' } });
    assert.equal(r.status, 403);
    const ok = await strict.api('POST', '/auth/signup', { body: { name: 'Eve Cust', email: 'eve2@example.com', password: 'longpassword' } });
    assert.equal(ok.status, 201);
  } finally { await strict.close(); }
});
