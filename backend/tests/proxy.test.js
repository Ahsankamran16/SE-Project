const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

async function wrongLogin(ctx, ip) {
  const res = await fetch(`${ctx.baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
    body: JSON.stringify({ email: 'customer@demo.com', password: 'wrong-password' }),
  });
  return res.status;
}

test('behind one trusted proxy the login limiter counts each client IP separately', async () => {
  const ctx = await startServer({ trustProxy: 1 });
  try {
    for (let i = 0; i < 5; i++) assert.equal(await wrongLogin(ctx, '203.0.113.7'), 401);
    assert.equal(await wrongLogin(ctx, '203.0.113.7'), 429);
    assert.equal(await wrongLogin(ctx, '198.51.100.9'), 401, 'another client must not be locked out');
  } finally { ctx.close(); }
});

test('with no trusted proxy a forged X-Forwarded-For cannot dodge the limiter', async () => {
  const ctx = await startServer({ trustProxy: 0 });
  try {
    for (let i = 0; i < 5; i++) assert.equal(await wrongLogin(ctx, `10.0.0.${i}`), 401);
    assert.equal(await wrongLogin(ctx, '10.9.9.9'), 429);
  } finally { ctx.close(); }
});
