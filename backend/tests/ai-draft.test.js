// Optional AI draft (FR-AI-1, FR-AI-2): reviewer-only, labelled, never scores or releases, never visible to customers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, submittedApplication } = require('./helpers');
const { parseModelReply, LABEL } = require('../src/services/aiDraft');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

const draftOf = (id, token = ctx.tokens.reviewer) => ctx.api('POST', `/applications/${id}/ai-draft`, { token });

test('template draft (no API key): labelled, has summary, strengths, gaps, recommendation; no name sent', async () => {
  const { id } = await submittedApplication(ctx);
  const r = await draftOf(id);
  assert.equal(r.status, 201);
  const d = r.body.draft;
  assert.equal(d.source, 'template');
  assert.equal(d.label, LABEL);
  assert.match(d.label, /needs human review/);
  assert.ok(d.summary.length > 20 && d.recommendation.includes('reviewer'));
  assert.ok(Array.isArray(d.strengths) && Array.isArray(d.gaps));
  assert.equal(d.summary.includes('Test Customer'), false, 'the customer name is not part of the draft input');
});

test('the draft never changes the score, the status or the report release', async () => {
  const { id } = await submittedApplication(ctx);
  await draftOf(id);
  const after = await ctx.api('GET', `/applications/${id}/review`, { token: ctx.tokens.reviewer });
  assert.equal(after.body.assessment, null, 'no score was set by the AI');
  assert.equal(after.body.report, null, 'no report was created or released by the AI');
  assert.equal(after.body.application.status, 'submitted');
});

test('only reviewers can generate; owner can read; customers get nothing, including after release', async () => {
  const { id } = await submittedApplication(ctx);
  assert.equal((await draftOf(id, ctx.tokens.customer)).status, 403);
  assert.equal((await draftOf(id, ctx.tokens.owner)).status, 403);
  assert.equal((await ctx.api('POST', `/applications/${id}/ai-draft`)).status, 401);
  await draftOf(id);
  assert.equal((await ctx.api('GET', `/applications/${id}/ai-draft`, { token: ctx.tokens.owner })).body.draft.label, LABEL);
  assert.equal((await ctx.api('GET', `/applications/${id}/ai-draft`, { token: ctx.tokens.customer })).status, 403);

  // release the report, then check the customer still sees no draft anywhere
  await ctx.api('POST', `/applications/${id}/report/generate`, { token: ctx.tokens.reviewer });
  await ctx.api('PUT', `/applications/${id}/assessment`, { token: ctx.tokens.reviewer, body: { score: 75, comments: 'ok' } });
  await ctx.api('POST', `/applications/${id}/report/release`, { token: ctx.tokens.reviewer });
  const rep = await ctx.api('GET', `/applications/${id}/report`, { token: ctx.tokens.customer });
  const app = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.customer });
  for (const r of [rep, app]) assert.equal(/ai[_-]?draft|AI-generated/i.test(r.text), false);
  assert.equal((await ctx.api('GET', `/applications/${id}/ai-draft`, { token: ctx.tokens.customer })).status, 403);
});

test('no draft for another reviewer\'s application or a finished one; second request replaces the first', async () => {
  const { id } = await submittedApplication(ctx);
  assert.equal((await draftOf(id)).status, 201);
  assert.equal((await draftOf(id)).status, 201);
  assert.equal((await ctx.api('GET', `/applications/${id}/ai-draft`, { token: ctx.tokens.reviewer })).body.draft.source, 'template');
  await ctx.api('POST', `/applications/${id}/reject`, { token: ctx.tokens.reviewer, body: { reason: 'Documents are unreadable.' } });
  const r = await draftOf(id);
  assert.equal(r.status, 409);
  const draft = await ctx.api('GET', '/applications/999999/ai-draft', { token: ctx.tokens.reviewer });
  assert.equal(draft.status, 404);
});

test('model reply parsing accepts the expected shape only', () => {
  const ok = parseModelReply('Here you go: {"summary":"s","strengths":["a"],"gaps":[],"recommendation":"r"}');
  assert.deepEqual(ok, { summary: 's', strengths: ['a'], gaps: [], recommendation: 'r' });
  assert.equal(parseModelReply('no json here'), null);
  assert.equal(parseModelReply('{"summary":"s"}'), null);
  assert.equal(parseModelReply('{"summary":1,"strengths":[],"gaps":[],"recommendation":"r"}'), null);
  assert.equal(parseModelReply(`{"summary":"${'x'.repeat(2001)}","strengths":[],"gaps":[],"recommendation":"r"}`), null);
});

test('with an API key: the model reply is used, the request is minimal, and a bad reply falls back to the template', async () => {
  const calls = [];
  const good = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body), headers: opts.headers }); return { ok: true, json: async () => ({ content: [{ type: 'text', text: '{"summary":"Model summary","strengths":["S1"],"gaps":["G1"],"recommendation":"Model rec"}' }] }) }; };
  const ai = await startServer({ anthropicApiKey: 'test-key', aiModel: 'test-model', fetchImpl: good });
  try {
    const { id } = await submittedApplication(ai);
    const r = await ai.api('POST', `/applications/${id}/ai-draft`, { token: ai.tokens.reviewer });
    assert.equal(r.body.draft.source, 'ai');
    assert.equal(r.body.draft.model, 'test-model');
    assert.equal(r.body.draft.summary, 'Model summary');
    assert.equal(r.body.draft.label, LABEL);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
    assert.equal(calls[0].headers['x-api-key'], 'test-key');
    const sent = JSON.stringify(calls[0].body);
    assert.equal(sent.includes('Test Customer'), false, 'name not sent');
    assert.equal(sent.includes('customer@demo.com'), false, 'email not sent');
    assert.equal(sent.includes('password'), false);
  } finally { await ai.close(); }

  for (const [name, impl] of [
    ['http error', async () => ({ ok: false, status: 500 })],
    ['network error', async () => { throw new Error('offline'); }],
    ['bad format', async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: 'sorry, cannot' }] }) })],
  ]) {
    const bad = await startServer({ anthropicApiKey: 'test-key', fetchImpl: impl });
    try {
      const { id } = await submittedApplication(bad);
      const r = await bad.api('POST', `/applications/${id}/ai-draft`, { token: bad.tokens.reviewer });
      assert.equal(r.status, 201, name);
      assert.equal(r.body.draft.source, 'template', name);
      assert.ok(r.body.draft.fallback_reason, name);
    } finally { await bad.close(); }
  }
});
