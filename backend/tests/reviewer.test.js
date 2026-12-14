// Reviewer API tests (T-E3). Test case IDs match test-results.md section 2.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, submittedApplication } = require('./helpers');

let ctx;
let reviewer2;
test.before(async () => {
  ctx = await startServer();
  const r = await ctx.api('POST', '/auth/signup', { body: { name: 'Second Reviewer', email: 'rev2@example.com', password: 'longpassword', role: 'reviewer' } });
  reviewer2 = r.body.token;
});
test.after(() => ctx.close());

const ids = (list) => list.map((a) => a.id);

test('TC-REV-01 queue: waiting lists submitted applications only; drafts and paid stay hidden', async () => {
  const { id } = await submittedApplication(ctx);
  const draft = (await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Draft only', profile: {} } })).body.application.id;
  const q = await ctx.api('GET', '/reviewer/queue', { token: ctx.tokens.reviewer });
  assert.equal(q.status, 200);
  assert.equal(q.body.scope, 'waiting');
  assert.ok(ids(q.body.applications).includes(id));
  assert.ok(!ids(q.body.applications).includes(draft));
  const row = q.body.applications.find((a) => a.id === id);
  assert.equal(row.status, 'submitted');
  assert.equal(row.document_count, 1);
  assert.equal(row.has_report, false);
  assert.equal(row.assessment_score, null);
  assert.equal(typeof q.body.counts.waiting, 'number');
});

test('TC-REV-02 queue: only reviewers; bad scope is 400', async () => {
  assert.equal((await ctx.api('GET', '/reviewer/queue', { token: ctx.tokens.customer })).status, 403);
  assert.equal((await ctx.api('GET', '/reviewer/queue', { token: ctx.tokens.owner })).status, 403);
  assert.equal((await ctx.api('GET', '/reviewer/queue')).status, 401);
  const bad = await ctx.api('GET', '/reviewer/queue?scope=everything', { token: ctx.tokens.reviewer });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.error.details[0].field, 'scope');
});

test('TC-REV-03 claim moves submitted to in_review, assigns the reviewer, and is repeatable', async () => {
  const { id } = await submittedApplication(ctx);
  const c = await ctx.api('POST', `/applications/${id}/claim`, { token: ctx.tokens.reviewer });
  assert.equal(c.status, 200);
  assert.equal(c.body.application.status, 'in_review');
  const meId = ctx.db.prepare(`SELECT id FROM users WHERE email='reviewer@demo.com'`).get().id;
  assert.equal(c.body.application.reviewer_id, meId);
  assert.equal((await ctx.api('POST', `/applications/${id}/claim`, { token: ctx.tokens.reviewer })).status, 200);

  const mine = await ctx.api('GET', '/reviewer/queue?scope=mine', { token: ctx.tokens.reviewer });
  assert.ok(ids(mine.body.applications).includes(id));
  const waiting = await ctx.api('GET', '/reviewer/queue?scope=waiting', { token: ctx.tokens.reviewer });
  assert.ok(!ids(waiting.body.applications).includes(id));
});

test('TC-REV-04 a second reviewer cannot claim, score or reject an application someone else claimed', async () => {
  const { id } = await submittedApplication(ctx);
  await ctx.api('POST', `/applications/${id}/claim`, { token: ctx.tokens.reviewer });
  const claim = await ctx.api('POST', `/applications/${id}/claim`, { token: reviewer2 });
  assert.equal(claim.status, 409);
  assert.equal(claim.body.error.code, 'ASSIGNED_TO_OTHER');
  const score = await ctx.api('PUT', `/applications/${id}/assessment`, { token: reviewer2, body: { score: 50 } });
  assert.equal(score.body.error.code, 'ASSIGNED_TO_OTHER');
  const rej = await ctx.api('POST', `/applications/${id}/reject`, { token: reviewer2, body: { reason: 'Not my application at all' } });
  assert.equal(rej.body.error.code, 'ASSIGNED_TO_OTHER');
  const other = await ctx.api('GET', '/reviewer/queue?scope=mine', { token: reviewer2 });
  assert.ok(!ids(other.body.applications).includes(id));
});

test('TC-REV-05 claim: customers and owners get 403; drafts are 404 for reviewers', async () => {
  const { id } = await submittedApplication(ctx);
  assert.equal((await ctx.api('POST', `/applications/${id}/claim`, { token: ctx.tokens.customer })).status, 403);
  assert.equal((await ctx.api('POST', `/applications/${id}/claim`, { token: ctx.tokens.owner })).status, 403);
  const draft = (await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Draft only', profile: {} } })).body.application.id;
  assert.equal((await ctx.api('POST', `/applications/${draft}/claim`, { token: ctx.tokens.reviewer })).status, 404);
  assert.equal((await ctx.api('POST', '/applications/999999/claim', { token: ctx.tokens.reviewer })).status, 404);
  assert.equal((await ctx.api('POST', '/applications/abc/claim', { token: ctx.tokens.reviewer })).status, 404);
});

test('TC-REV-06 review data: profile, documents, payment, checks and allowed actions', async () => {
  const { id } = await submittedApplication(ctx);
  const r = await ctx.api('GET', `/applications/${id}/review`, { token: ctx.tokens.reviewer });
  assert.equal(r.status, 200);
  assert.equal(r.body.application.profile.full_name, 'Test Customer');
  assert.equal(r.body.documents.length, 1);
  assert.equal(r.body.documents[0].stored_name, undefined, 'internal file name must not leak');
  assert.equal(r.body.payment.status, 'confirmed');
  assert.equal(r.body.assessment, null);
  assert.equal(r.body.report, null);
  assert.deepEqual(r.body.checks, {
    profile_complete: true, profile_issues: [], document_count: 1, document_types: ['passport'], payment_confirmed: true,
  });
  assert.deepEqual(r.body.actions, { can_claim: true, can_assess: true, can_generate_report: true, can_release: false, can_reject: true });

  // owner may look, but has no reviewer actions; customer may not use this endpoint
  const o = await ctx.api('GET', `/applications/${id}/review`, { token: ctx.tokens.owner });
  assert.equal(o.status, 200);
  assert.ok(Object.values(o.body.actions).every((v) => v === false));
  assert.equal((await ctx.api('GET', `/applications/${id}/review`, { token: ctx.tokens.customer })).status, 403);
});

test('TC-REV-07 assessment: score validation', async () => {
  const { id } = await submittedApplication(ctx);
  const put = (body) => ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.reviewer, body });
  for (const score of [-1, 101, '80', null, undefined, Number.NaN]) {
    const r = await put({ score });
    assert.equal(r.status, 400, `score ${String(score)} should be rejected`);
    assert.equal(r.body.error.details[0].field, 'score');
  }
  const r = await put({ score: 70, comments: 42, recommendation: 'x'.repeat(2001) });
  assert.deepEqual(r.body.error.details.map((d) => d.field).sort(), ['comments', 'recommendation']);
  // a rejected request must not claim the application
  const app = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.reviewer });
  assert.equal(app.body.application.status, 'submitted');
});

test('TC-REV-08 assessment: save claims a waiting application; update replaces the score', async () => {
  const { id } = await submittedApplication(ctx);
  const first = await ctx.api('PUT', `/applications/${id}/assessment`, {
    token: ctx.tokens.reviewer, body: { score: 72.46, comments: '  Good evidence  ', recommendation: 'Canada first' },
  });
  assert.equal(first.status, 200);
  assert.equal(first.body.assessment.score, 72.5);
  assert.equal(first.body.assessment.comments, 'Good evidence');
  assert.equal(first.body.assessment.reviewer_name, 'Demo Reviewer');
  assert.equal(first.body.application.status, 'in_review');

  const second = await ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.reviewer, body: { score: 90 } });
  assert.equal(second.body.assessment.score, 90);
  assert.equal(second.body.assessment.comments, '');
  assert.equal(ctx.db.prepare('SELECT COUNT(*) c FROM assessments WHERE application_id = ?').get(id).c, 1);

  const got = await ctx.api('GET', `/applications/${id}/assessment`, { token: ctx.tokens.owner });
  assert.equal(got.status, 200);
  assert.equal(got.body.assessment.score, 90);
  assert.equal((await ctx.api('GET', `/applications/${id}/assessment`, { token: ctx.tokens.customer })).status, 403);
  assert.equal((await ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.owner, body: { score: 10 } })).status, 403);
  assert.equal((await ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.customer, body: { score: 100 } })).status, 403);
});

test('TC-REV-09 full flow: claim, score, generate, release; customer then sees report and score; assessment is frozen', async () => {
  const { id } = await submittedApplication(ctx);
  const r = ctx.tokens.reviewer;
  await ctx.api('POST', `/applications/${id}/claim`, { token: r });
  await ctx.api('PUT', `/applications/${id}/assessment`, { token: r, body: { score: 84, comments: 'Strong profile', recommendation: 'Proceed' } });
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: r })).status, 201);

  const before = await ctx.api('GET', `/applications/${id}/review`, { token: r });
  assert.equal(before.body.actions.can_release, true);

  const rel = await ctx.api('POST', `/applications/${id}/report/release`, { token: r });
  assert.equal(rel.status, 200);
  const report = await ctx.api('GET', `/applications/${id}/report`, { token: ctx.tokens.customer });
  assert.equal(report.status, 200);
  assert.equal(report.body.assessment.score, 84);
  assert.equal(report.body.report.content.top_places.length, 3);

  const frozen = await ctx.api('PUT', `/applications/${id}/assessment`, { token: r, body: { score: 10 } });
  assert.equal(frozen.status, 409);
  assert.equal(frozen.body.error.code, 'ALREADY_RELEASED');
  assert.equal((await ctx.api('POST', `/applications/${id}/reject`, { token: r, body: { reason: 'Changed my mind later' } })).status, 409);

  const done = await ctx.api('GET', '/reviewer/queue?scope=done', { token: r });
  assert.ok(ids(done.body.applications).includes(id));
});

test('TC-REV-10 reject: needs a reason; customer sees status and reason; no report is ever released', async () => {
  const { id } = await submittedApplication(ctx);
  const r = ctx.tokens.reviewer;
  const short = await ctx.api('POST', `/applications/${id}/reject`, { token: r, body: { reason: 'no' } });
  assert.equal(short.status, 400);
  assert.equal((await ctx.api('POST', `/applications/${id}/reject`, { token: ctx.tokens.customer, body: { reason: 'I reject myself here' } })).status, 403);

  const ok = await ctx.api('POST', `/applications/${id}/reject`, { token: r, body: { reason: 'Passport copy is unreadable and expired' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.application.status, 'rejected');
  assert.equal(ok.body.application.rejection_reason, 'Passport copy is unreadable and expired');

  const mine = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.customer });
  assert.equal(mine.body.application.status, 'rejected');
  assert.equal(mine.body.application.rejection_reason, 'Passport copy is unreadable and expired');
  // DEF-02: the customer is told the application was rejected, not "not released yet"
  const rep = await ctx.api('GET', `/applications/${id}/report`, { token: ctx.tokens.customer });
  assert.equal(rep.status, 409);
  assert.equal(rep.body.error.code, 'APPLICATION_REJECTED');
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: r })).status, 409);
  assert.equal((await ctx.api('POST', `/applications/${id}/reject`, { token: r, body: { reason: 'Rejecting a second time' } })).body.error.code, 'ALREADY_REJECTED');
  assert.equal((await ctx.api('POST', `/applications/${id}/claim`, { token: r })).status, 409);
});

test('TC-REV-11 dashboards count reviewer work', async () => {
  const before = (await ctx.api('GET', '/dashboard', { token: reviewer2 })).body.dashboard;
  const { id } = await submittedApplication(ctx);
  await ctx.api('PUT', `/applications/${id}/assessment`, { token: reviewer2, body: { score: 55 } });
  const after = (await ctx.api('GET', '/dashboard', { token: reviewer2 })).body.dashboard;
  assert.equal(after.my_in_review, before.my_in_review + 1);
  assert.equal(after.my_assessments_scored, before.my_assessments_scored + 1);
});

test('TC-REV-12 DEF-01 regression: another reviewer cannot generate or release a claimed application', async () => {
  const { id } = await submittedApplication(ctx);
  const r = ctx.tokens.reviewer;
  await ctx.api('PUT', `/applications/${id}/assessment`, { token: r, body: { score: 80 } });
  const owner = ctx.db.prepare('SELECT reviewer_id FROM applications WHERE id = ?').get(id).reviewer_id;

  const gen = await ctx.api('POST', `/applications/${id}/report/generate`, { token: reviewer2 });
  assert.equal(gen.status, 409);
  assert.equal(gen.body.error.code, 'ASSIGNED_TO_OTHER');

  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: r })).status, 201);
  const rel = await ctx.api('POST', `/applications/${id}/report/release`, { token: reviewer2 });
  assert.equal(rel.status, 409);
  assert.equal(rel.body.error.code, 'ASSIGNED_TO_OTHER');

  const row = ctx.db.prepare('SELECT status, reviewer_id FROM applications WHERE id = ?').get(id);
  assert.deepEqual(row, { status: 'in_review', reviewer_id: owner });
  const report = ctx.db.prepare('SELECT generated_by, released_at FROM reports WHERE application_id = ?').get(id);
  assert.equal(report.generated_by, owner);
  assert.equal(report.released_at, null);

  // the assigned reviewer can still release
  assert.equal((await ctx.api('POST', `/applications/${id}/report/release`, { token: r })).status, 200);
});
