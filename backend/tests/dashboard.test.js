const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, submittedApplication, FULL_PROFILE } = require('./helpers');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

test('dashboards reflect each role and the workflow state', async () => {
  const c = ctx.tokens.customer;
  const r = ctx.tokens.reviewer;
  const o = ctx.tokens.owner;
  const reviewerId = ctx.db.prepare(`SELECT id FROM users WHERE email='reviewer@demo.com'`).get().id;

  // 1 draft, 1 submitted (in queue), 1 released
  await ctx.api('POST', '/applications', { token: c, body: { title: 'Only a draft', profile: FULL_PROFILE } });
  await submittedApplication(ctx);
  const done = await submittedApplication(ctx);
  await ctx.api('POST', `/applications/${done.id}/report/generate`, { token: r });
  ctx.db.prepare('INSERT INTO assessments(application_id,reviewer_id,score) VALUES (?,?,?)').run(done.id, reviewerId, 70);
  await ctx.api('POST', `/applications/${done.id}/report/release`, { token: r });

  const cd = (await ctx.api('GET', '/dashboard', { token: c })).body;
  assert.equal(cd.role, 'customer');
  assert.equal(cd.dashboard.total_applications, 3);
  assert.equal(cd.dashboard.by_status.draft, 1);
  assert.equal(cd.dashboard.by_status.submitted, 1);
  assert.equal(cd.dashboard.reports_available, 1);
  assert.equal(cd.dashboard.recent_applications.length, 3);

  const rd = (await ctx.api('GET', '/dashboard', { token: r })).body;
  assert.equal(rd.role, 'reviewer');
  assert.equal(rd.dashboard.waiting_in_queue, 1);
  assert.equal(rd.dashboard.my_completed, 1);
  assert.equal(rd.dashboard.my_assessments_scored, 1);
  assert.equal(rd.dashboard.queue.length, 1);

  const od = (await ctx.api('GET', '/dashboard', { token: o })).body;
  assert.equal(od.role, 'business_owner');
  assert.equal(od.dashboard.assessments_done, 1);
  assert.equal(od.dashboard.assessments_in_process, 1);
  assert.equal(od.dashboard.awaiting_submission, 1);
  assert.equal(od.dashboard.payments_confirmed, 2);
  assert.equal(od.dashboard.revenue_cents, 2 * ctx.config.assessmentFeeCents);
  assert.equal(od.dashboard.average_reviewer_score, 70);
});

test('a new customer only sees their own (empty) dashboard; dashboard needs login', async () => {
  const s = await ctx.api('POST', '/auth/signup', { body: { name: 'Fresh User', email: 'fresh@example.com', password: 'longpassword' } });
  const d = await ctx.api('GET', '/dashboard', { token: s.body.token });
  assert.equal(d.body.dashboard.total_applications, 0);
  assert.equal((await ctx.api('GET', '/dashboard')).status, 401);
});

test('unknown routes return a JSON 404', async () => {
  const r = await ctx.api('GET', '/nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.error.code, 'NOT_FOUND');
});

test('malformed JSON body returns 400, not 500', async () => {
  const res = await fetch(ctx.baseUrl + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' });
  assert.equal(res.status, 400);
});
