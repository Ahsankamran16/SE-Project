const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, submittedApplication, FULL_PROFILE } = require('./helpers');
const { rankDestinations } = require('../src/services/scoring');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

const reviewerId = () => ctx.db.prepare(`SELECT id FROM users WHERE email='reviewer@demo.com'`).get().id;
// Stand-in for the reviewer assessment API (T-E3): insert the assessment row directly.
const addAssessment = (appId, score = 82) =>
  ctx.db.prepare('INSERT INTO assessments(application_id,reviewer_id,score,comments,recommendation) VALUES (?,?,?,?,?)')
    .run(appId, reviewerId(), score, 'Strong profile', 'Proceed with Canada');

test('scoring: returns 3 distinct countries ranked best first, and a stronger profile scores higher', () => {
  const models = require('../src/models')(ctx.db);
  const args = [models.scoring.activePathways(), models.scoring.activeCriteria()];
  const strong = rankDestinations(FULL_PROFILE, ...args);
  const weak = rankDestinations({ ...FULL_PROFILE, age: 60, education_level: 'high_school', years_experience: 0, language_level: 'none', savings_usd: 0, occupation: 'Painter' }, ...args);
  assert.equal(new Set(strong.map((s) => s.country)).size, strong.length);
  assert.ok(strong[0].score >= strong[1].score && strong[1].score >= strong[2].score);
  assert.ok(strong[0].score > weak[0].score);
  assert.ok(strong[0].score <= 100 && weak[weak.length - 1].score >= 0);
});

test('reviewer generates a report with exactly 3 top places; application moves to in_review', async () => {
  const { id } = await submittedApplication(ctx);
  const gen = await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.reviewer });
  assert.equal(gen.status, 201);
  assert.equal(gen.body.report.content.top_places.length, 3);
  assert.deepEqual(gen.body.report.content.top_places.map((p) => p.rank), [1, 2, 3]);
  assert.ok(gen.body.report.content.disclaimer);
  assert.equal(gen.body.report.released_at, null);
  const app = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.reviewer });
  assert.equal(app.body.application.status, 'in_review');
  // regenerate is allowed while unreleased
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.reviewer })).status, 201);
});

test('generate: only reviewers, and only for submitted/in-review applications', async () => {
  const draft = (await ctx.api('POST', '/applications', { token: ctx.tokens.customer, body: { title: 'Just a draft', profile: FULL_PROFILE } })).body.application.id;
  assert.equal((await ctx.api('POST', `/applications/${draft}/report/generate`, { token: ctx.tokens.reviewer })).status, 404);
  const { id } = await submittedApplication(ctx);
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.customer })).status, 403);
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.owner })).status, 403);
});

test('RELEASE GATE: customer cannot read the report before release, can after', async () => {
  const { id } = await submittedApplication(ctx);
  const c = ctx.tokens.customer;
  const r = ctx.tokens.reviewer;

  // no report yet and a draft report both give the customer the same 403
  assert.equal((await ctx.api('GET', `/applications/${id}/report`, { token: c })).status, 403);
  await ctx.api('POST', `/applications/${id}/report/generate`, { token: r });
  const blocked = await ctx.api('GET', `/applications/${id}/report`, { token: c });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.error.code, 'FORBIDDEN');
  assert.equal(blocked.text.includes('top_places'), false);

  // reviewer and owner may read the draft
  assert.equal((await ctx.api('GET', `/applications/${id}/report`, { token: r })).status, 200);
  assert.equal((await ctx.api('GET', `/applications/${id}/report`, { token: ctx.tokens.owner })).status, 200);

  // release needs the reviewer's assessment score first
  const early = await ctx.api('POST', `/applications/${id}/report/release`, { token: r });
  assert.equal(early.status, 409);
  assert.equal(early.body.error.code, 'ASSESSMENT_REQUIRED');
  assert.equal((await ctx.api('GET', `/applications/${id}/report`, { token: c })).status, 403);

  // customers can never release their own report
  assert.equal((await ctx.api('POST', `/applications/${id}/report/release`, { token: c })).status, 403);

  addAssessment(id, 88);
  const rel = await ctx.api('POST', `/applications/${id}/report/release`, { token: r });
  assert.equal(rel.status, 200);
  assert.equal(rel.body.application.status, 'released');
  assert.ok(rel.body.report.released_at);

  const open = await ctx.api('GET', `/applications/${id}/report`, { token: c });
  assert.equal(open.status, 200);
  assert.equal(open.body.report.content.top_places.length, 3);
  assert.equal(open.body.assessment.score, 88);

  // released reports are frozen
  assert.equal((await ctx.api('POST', `/applications/${id}/report/generate`, { token: r })).status, 409);
  assert.equal((await ctx.api('POST', `/applications/${id}/report/release`, { token: r })).status, 409);
});

test("another customer cannot read someone else's released report", async () => {
  const { id } = await submittedApplication(ctx);
  await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.reviewer });
  addAssessment(id);
  await ctx.api('POST', `/applications/${id}/report/release`, { token: ctx.tokens.reviewer });
  const other = await ctx.api('POST', '/auth/signup', { body: { name: 'Nosy Parker', email: 'nosy@example.com', password: 'longpassword' } });
  assert.equal((await ctx.api('GET', `/applications/${id}/report`, { token: other.body.token })).status, 404);
});

test('release requires a generated report', async () => {
  const { id } = await submittedApplication(ctx);
  const r = await ctx.api('POST', `/applications/${id}/report/release`, { token: ctx.tokens.reviewer });
  assert.equal(r.status, 409); // still "submitted", not in review
});

test('DEF-03: when several pathways score 100, the one the profile exceeds by most ranks first, and the order is stable', () => {
  const models = require('../src/models')(ctx.db);
  const args = [models.scoring.activePathways(), models.scoring.activeCriteria()];
  const strong = { ...FULL_PROFILE, age: 29, education_level: 'master', years_experience: 6, language_level: 'advanced', savings_usd: 22000 };
  const a = rankDestinations(strong, ...args);
  const b = rankDestinations(strong, ...args);
  assert.deepEqual(a.map((s) => s.country), b.map((s) => s.country), 'same input gives the same order');
  const tied = a.filter((s) => s.score === a[0].score);
  assert.ok(tied.length >= 2, 'this profile really does tie at the top (otherwise the test proves nothing)');
  for (let i = 1; i < tied.length; i++) assert.ok(tied[i - 1].margin >= tied[i].margin, 'ties are ordered by margin');
  assert.ok(tied[0].margin > tied[tied.length - 1].margin, 'margins differ, so the order carries information');
});

test('DEF-03: a profile that clearly exceeds a pathway ranks it above one it only just meets', () => {
  const models = require('../src/models')(ctx.db);
  const pathways = models.scoring.activePathways().slice(0, 2).map((p, i) => ({
    ...p, country: `C${i}`,
    requirements: { ...p.requirements, ideal_age: [20, 40], education: 'bachelor', experience_years: i === 0 ? 2 : 8, language: 'intermediate', funds_usd: i === 0 ? 5000 : 20000, in_demand: ['engineer'] },
  }));
  const profile = { ...FULL_PROFILE, age: 30, education_level: 'master', years_experience: 8, language_level: 'advanced', savings_usd: 20000, occupation: 'Engineer' };
  const ranked = rankDestinations(profile, pathways, models.scoring.activeCriteria());
  assert.equal(ranked[0].score, ranked[1].score, 'both score 100');
  assert.equal(ranked[0].country, 'C0', 'far-exceeded requirements rank above just-met ones');
});
