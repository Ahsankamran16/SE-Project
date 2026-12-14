const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, submittedApplication } = require('./helpers');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

const owner = () => ctx.tokens.owner;
const getConfig = async () => (await ctx.api('GET', '/score-config', { token: owner() })).body;
const fields = (res) => (res.body.error.details || []).map((d) => d.field);
const NEW_PATHWAY = {
  country: 'Portugal', name: 'D8 Digital Nomad', description: 'Remote-work residence.',
  requirements: { ideal_age: [25, 45], education: 'bachelor', experience_years: 2, language: 'basic', funds_usd: 9000, in_demand: ['Software', ' DESIGNER '] },
};

test('TC-OWN-01 only the Business Owner can read or change the score configuration', async () => {
  for (const [method, url, body] of [
    ['GET', '/score-config'], ['PUT', '/score-config/criteria', { criteria: [{ key: 'age', weight: 5 }] }],
    ['POST', '/score-config/pathways', NEW_PATHWAY], ['PATCH', '/score-config/pathways/1', { active: false }],
  ]) {
    assert.equal((await ctx.api(method, url, { body })).status, 401, `${method} ${url} without token`);
    assert.equal((await ctx.api(method, url, { token: ctx.tokens.customer, body })).status, 403, `${method} ${url} customer`);
    assert.equal((await ctx.api(method, url, { token: ctx.tokens.reviewer, body })).status, 403, `${method} ${url} reviewer`);
  }
});

test('TC-OWN-02 owner reads all criteria and pathways with active flags', async () => {
  const cfg = await getConfig();
  assert.equal(cfg.criteria.length, 6);
  assert.equal(cfg.pathways.length, 8);
  assert.ok(cfg.criteria.every((c) => c.active === true && typeof c.weight === 'number'));
  assert.ok(cfg.pathways.every((p) => p.active === true && Array.isArray(p.requirements.ideal_age)));
});

test('TC-OWN-03 owner changes weight, label and active; changes persist', async () => {
  const res = await ctx.api('PUT', '/score-config/criteria', {
    token: owner(), body: { criteria: [{ key: 'age', weight: 5.5 }, { key: 'funds', label: 'Savings', active: false }] },
  });
  assert.equal(res.status, 200);
  const age = res.body.criteria.find((c) => c.key === 'age');
  const funds = res.body.criteria.find((c) => c.key === 'funds');
  assert.equal(age.weight, 5.5);
  assert.equal(funds.label, 'Savings');
  assert.equal(funds.active, false);
  assert.deepEqual((await getConfig()).criteria, res.body.criteria);
  // restore
  await ctx.api('PUT', '/score-config/criteria', { token: owner(), body: { criteria: [{ key: 'age', weight: 15 }, { key: 'funds', label: 'Settlement funds', active: true }] } });
});

test('TC-OWN-04 invalid criteria changes are rejected and nothing is saved', async () => {
  const before = (await getConfig()).criteria;
  const bad = async (criteria, expectedField) => {
    const res = await ctx.api('PUT', '/score-config/criteria', { token: owner(), body: { criteria } });
    assert.equal(res.status, 400, JSON.stringify(criteria));
    if (expectedField) assert.ok(fields(res).includes(expectedField), `${expectedField} in ${fields(res)}`);
  };
  await bad([], 'criteria');
  await bad([{ key: 'nope', weight: 1 }], 'criteria[0].key');
  await bad([{ key: 'age', weight: -1 }], 'criteria[0].weight');
  await bad([{ key: 'age', weight: '10' }], 'criteria[0].weight');
  await bad([{ key: 'age', weight: 100000 }], 'criteria[0].weight');
  await bad([{ key: 'age', active: 'yes' }], 'criteria[0].active');
  await bad([{ key: 'age' }], 'criteria[0]');
  await bad([{ key: 'age', weight: 1 }, { key: 'age', weight: 2 }], 'criteria[1].key');
  await bad([{ key: 'age', weight: 1, colour: 'red' }], 'criteria[0].colour');
  // one valid change plus one invalid change must not be half-applied
  await bad([{ key: 'age', weight: 99 }, { key: 'education', weight: -5 }], 'criteria[1].weight');
  // cannot switch everything off or set every weight to 0
  const keys = before.map((c) => c.key);
  await bad(keys.map((key) => ({ key, active: false })), 'criteria');
  await bad(keys.map((key) => ({ key, weight: 0 })), 'criteria');
  assert.deepEqual((await getConfig()).criteria, before);
  assert.equal((await ctx.api('PUT', '/score-config/criteria', { token: owner() })).status, 400);
});

test('TC-OWN-05 owner adds a pathway; keywords are normalised; duplicates are refused', async () => {
  const res = await ctx.api('POST', '/score-config/pathways', { token: owner(), body: NEW_PATHWAY });
  assert.equal(res.status, 201);
  assert.equal(res.body.pathway.country, 'Portugal');
  assert.equal(res.body.pathway.active, true);
  assert.deepEqual(res.body.pathway.requirements.in_demand, ['software', 'designer']);
  assert.equal((await getConfig()).pathways.length, 9);
  const dup = await ctx.api('POST', '/score-config/pathways', { token: owner(), body: { ...NEW_PATHWAY, country: 'portugal', name: 'd8 digital nomad' } });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'PATHWAY_EXISTS');
});

test('TC-OWN-06 invalid pathways are rejected with the failing fields', async () => {
  const post = (body) => ctx.api('POST', '/score-config/pathways', { token: owner(), body });
  let res = await post({});
  assert.equal(res.status, 400);
  assert.deepEqual(fields(res).sort(), ['country', 'name', 'requirements']);
  res = await post({ ...NEW_PATHWAY, requirements: { ideal_age: [50, 20], education: 'degree', experience_years: -1, language: 'fluent', funds_usd: 'lots', in_demand: [], extra: 1 } });
  assert.equal(res.status, 400);
  for (const f of ['ideal_age', 'education', 'experience_years', 'language', 'funds_usd', 'in_demand', 'extra']) assert.ok(fields(res).includes(`requirements.${f}`), f);
  res = await post({ ...NEW_PATHWAY, country: 'X', name: 'N'.repeat(500), colour: 'red', active: 'yes' });
  assert.deepEqual(fields(res).sort(), ['active', 'colour', 'country', 'name']);
  assert.equal((await post([])).status, 400);
});

test('TC-OWN-07 owner edits and deactivates a pathway; unknown ids and empty edits fail', async () => {
  const id = (await getConfig()).pathways.find((p) => p.country === 'Portugal').id;
  const url = `/score-config/pathways/${id}`;
  let res = await ctx.api('PATCH', url, { token: owner(), body: { description: 'Updated text', active: false } });
  assert.equal(res.status, 200);
  assert.equal(res.body.pathway.description, 'Updated text');
  assert.equal(res.body.pathway.active, false);
  assert.equal(res.body.pathway.requirements.funds_usd, 9000); // untouched
  res = await ctx.api('PATCH', url, { token: owner(), body: { requirements: { ...NEW_PATHWAY.requirements, funds_usd: 1000 } } });
  assert.equal(res.body.pathway.requirements.funds_usd, 1000);
  assert.equal((await ctx.api('PATCH', url, { token: owner(), body: {} })).status, 400);
  assert.equal((await ctx.api('PATCH', url, { token: owner(), body: { requirements: { education: 'x' } } })).status, 400);
  assert.equal((await ctx.api('PATCH', '/score-config/pathways/999999', { token: owner(), body: { active: false } })).status, 404);
  assert.equal((await ctx.api('PATCH', '/score-config/pathways/abc', { token: owner(), body: { active: false } })).status, 404);
  const clash = await ctx.api('PATCH', url, { token: owner(), body: { country: 'Canada', name: 'Express Entry (Skilled Worker)' } });
  assert.equal(clash.status, 409);
});

test('TC-OWN-08 new reports use the current configuration; inactive pathways and criteria are excluded', async () => {
  const cfg = await getConfig();
  const keep = 'funds';
  await ctx.api('PUT', '/score-config/criteria', { token: owner(), body: { criteria: cfg.criteria.map((c) => ({ key: c.key, active: c.key === keep })) } });
  const canada = cfg.pathways.find((p) => p.country === 'Canada');
  await ctx.api('PATCH', `/score-config/pathways/${canada.id}`, { token: owner(), body: { active: false } });

  const { id } = await submittedApplication(ctx);
  const gen = await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.reviewer });
  assert.equal(gen.status, 201);
  const content = gen.body.report.content;
  assert.deepEqual(content.scoring_basis.map((c) => c.key), [keep]);
  assert.ok(content.top_places.every((p) => p.breakdown.length === 1 && p.breakdown[0].key === keep));
  const countries = [...content.top_places, ...content.other_options].map((p) => p.country);
  assert.ok(!countries.includes('Canada'));
});

test('TC-OWN-09 a released report does not change when the configuration changes', async () => {
  // start from a clean, fully active configuration
  const cfg = await getConfig();
  await ctx.api('PUT', '/score-config/criteria', { token: owner(), body: { criteria: cfg.criteria.map((c) => ({ key: c.key, active: true, weight: 10 })) } });
  const { id } = await submittedApplication(ctx);
  await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.reviewer });
  const reviewerId = ctx.db.prepare(`SELECT id FROM users WHERE email='reviewer@demo.com'`).get().id;
  ctx.db.prepare('INSERT INTO assessments(application_id,reviewer_id,score) VALUES (?,?,?)').run(id, reviewerId, 80);
  assert.equal((await ctx.api('POST', `/applications/${id}/report/release`, { token: ctx.tokens.reviewer })).status, 200);
  const before = (await ctx.api('GET', `/applications/${id}/report`, { token: ctx.tokens.customer })).body.report.content;

  await ctx.api('PUT', '/score-config/criteria', { token: owner(), body: { criteria: [{ key: 'age', weight: 500 }, { key: 'education', active: false }] } });
  const after = (await ctx.api('GET', `/applications/${id}/report`, { token: ctx.tokens.customer })).body.report.content;
  assert.deepEqual(after, before);
});
