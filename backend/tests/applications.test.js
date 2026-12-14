const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer, submittedApplication, FULL_PROFILE } = require('./helpers');

let ctx;
test.before(async () => { ctx = await startServer(); });
test.after(() => ctx.close());

const createApp = (token, body = { title: 'Move abroad', profile: FULL_PROFILE }) => ctx.api('POST', '/applications', { token, body });

test('customer can create multiple applications and list only their own', async () => {
  const t = ctx.tokens.customer;
  assert.equal((await createApp(t)).status, 201);
  assert.equal((await createApp(t, { title: 'Second try', profile: {} })).status, 201);
  const other = await ctx.api('POST', '/auth/signup', { body: { name: 'Other Person', email: 'other@example.com', password: 'longpassword' } });
  await createApp(other.body.token);
  const mine = await ctx.api('GET', '/applications', { token: t });
  assert.equal(mine.body.applications.length, 2);
  assert.ok(mine.body.applications.every((a) => a.customer_email === 'customer@demo.com'));
});

test('create validates title and profile values', async () => {
  const r = await createApp(ctx.tokens.customer, { title: 'x', profile: { age: 5, education_level: 'wizard' } });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.error.details.map((d) => d.field).sort(), ['age', 'education_level', 'title']);
});

test('only customers can create applications', async () => {
  assert.equal((await createApp(ctx.tokens.reviewer)).status, 403);
  assert.equal((await createApp(ctx.tokens.owner)).status, 403);
});

test("a customer cannot read or change another customer's application", async () => {
  const created = await createApp(ctx.tokens.customer);
  const id = created.body.application.id;
  const other = await ctx.api('POST', '/auth/signup', { body: { name: 'Mallory Doe', email: 'mallory@example.com', password: 'longpassword' } });
  assert.equal((await ctx.api('GET', `/applications/${id}`, { token: other.body.token })).status, 404);
  assert.equal((await ctx.api('PATCH', `/applications/${id}`, { token: other.body.token, body: { title: 'hijacked' } })).status, 404);
  assert.equal((await ctx.api('POST', `/applications/${id}/payment`, { token: other.body.token, body: { method: 'wallet' } })).status, 404);
});

test('patch merges profile fields while editable', async () => {
  const created = await createApp(ctx.tokens.customer, { title: 'Patch me', profile: { age: 30 } });
  const id = created.body.application.id;
  const r = await ctx.api('PATCH', `/applications/${id}`, { token: ctx.tokens.customer, body: { profile: { occupation: 'Nurse' } } });
  assert.equal(r.status, 200);
  assert.equal(r.body.application.profile.age, 30);
  assert.equal(r.body.application.profile.occupation, 'Nurse');
});

test('payment: validation, success, and double payment is rejected', async () => {
  const t = ctx.tokens.customer;
  const id = (await createApp(t)).body.application.id;
  assert.equal((await ctx.api('POST', `/applications/${id}/payment`, { token: t, body: { method: 'cheque' } })).status, 400);
  assert.equal((await ctx.api('POST', `/applications/${id}/payment`, { token: t, body: { method: 'card', card_last4: '12' } })).status, 400);
  const ok = await ctx.api('POST', `/applications/${id}/payment`, { token: t, body: { method: 'card', card_last4: '4242' } });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.payment.status, 'confirmed');
  assert.equal(ok.body.payment.amount_cents, ctx.config.assessmentFeeCents);
  assert.equal(ok.body.application.status, 'paid');
  const again = await ctx.api('POST', `/applications/${id}/payment`, { token: t, body: { method: 'wallet' } });
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'ALREADY_PAID');
});

test('payment: test card 0002 is declined and the application stays draft', async () => {
  const t = ctx.tokens.customer;
  const id = (await createApp(t)).body.application.id;
  const r = await ctx.api('POST', `/applications/${id}/payment`, { token: t, body: { method: 'card', card_last4: '0002' } });
  assert.equal(r.status, 402);
  assert.equal(r.body.error.code, 'PAYMENT_DECLINED');
  assert.equal((await ctx.api('GET', `/applications/${id}`, { token: t })).body.application.status, 'draft');
});

test('submit requires payment, then complete profile, then at least one document', async () => {
  const t = ctx.tokens.customer;
  const id = (await createApp(t, { title: 'Incomplete one', profile: { age: 30 } })).body.application.id;
  const unpaid = await ctx.api('POST', `/applications/${id}/submit`, { token: t });
  assert.equal(unpaid.status, 402);
  assert.equal(unpaid.body.error.code, 'PAYMENT_REQUIRED');
  await ctx.api('POST', `/applications/${id}/payment`, { token: t, body: { method: 'wallet' } });
  const incomplete = await ctx.api('POST', `/applications/${id}/submit`, { token: t });
  assert.equal(incomplete.status, 422);
  const fields = incomplete.body.error.details.map((d) => d.field);
  assert.ok(fields.includes('full_name') && fields.includes('documents'));
});

test('full happy path: pay, upload, submit; then it is locked and visible to staff', async () => {
  const { id, submit } = await submittedApplication(ctx);
  assert.equal(submit.status, 200);
  assert.equal(submit.body.application.status, 'submitted');
  assert.ok(submit.body.application.submitted_at);
  const t = ctx.tokens.customer;
  assert.equal((await ctx.api('POST', `/applications/${id}/submit`, { token: t })).status, 409);
  assert.equal((await ctx.api('PATCH', `/applications/${id}`, { token: t, body: { title: 'changed' } })).status, 409);
  assert.equal((await ctx.api('POST', `/applications/${id}/documents`, { token: t, form: ctx.pdfForm() })).status, 409);
  const staff = await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.reviewer });
  assert.equal(staff.status, 200);
  assert.equal(staff.body.application.profile.occupation, 'Software Engineer');
  assert.equal(staff.body.documents.length, 1);
  assert.equal(staff.body.payment.status, 'confirmed');
});

test('staff cannot see unpaid drafts or paid-but-unsubmitted applications', async () => {
  const id = (await createApp(ctx.tokens.customer)).body.application.id;
  assert.equal((await ctx.api('GET', `/applications/${id}`, { token: ctx.tokens.reviewer })).status, 404);
  const list = await ctx.api('GET', '/applications', { token: ctx.tokens.reviewer });
  assert.ok(!list.body.applications.some((a) => a.id === id));
});

test('documents: type/size validation, download access and delete', async () => {
  const t = ctx.tokens.customer;
  const id = (await createApp(t)).body.application.id;

  const bad = new FormData();
  bad.append('file', new Blob(['MZ'], { type: 'application/x-msdownload' }), 'virus.exe');
  assert.equal((await ctx.api('POST', `/applications/${id}/documents`, { token: t, form: bad })).status, 400);

  const spoof = new FormData();
  spoof.append('file', new Blob(['x'], { type: 'application/pdf' }), 'notes.exe');
  assert.equal((await ctx.api('POST', `/applications/${id}/documents`, { token: t, form: spoof })).status, 400);

  const big = new FormData();
  big.append('file', new Blob([Buffer.alloc(5 * 1024 * 1024 + 10)], { type: 'application/pdf' }), 'big.pdf');
  assert.equal((await ctx.api('POST', `/applications/${id}/documents`, { token: t, form: big })).status, 413);

  const wrongType = ctx.pdfForm('selfie');
  assert.equal((await ctx.api('POST', `/applications/${id}/documents`, { token: t, form: wrongType })).status, 400);

  const up = await ctx.api('POST', `/applications/${id}/documents`, { token: t, form: ctx.pdfForm('passport') });
  assert.equal(up.status, 201);
  assert.equal(up.body.document.stored_name, undefined);
  const docId = up.body.document.id;

  const dl = await ctx.api('GET', `/documents/${docId}/download`, { token: t });
  assert.equal(dl.status, 200);
  assert.match(dl.text, /%PDF-1.4/);

  const other = await ctx.api('POST', '/auth/signup', { body: { name: 'Snoop Dogg', email: 'snoop@example.com', password: 'longpassword' } });
  assert.equal((await ctx.api('GET', `/documents/${docId}/download`, { token: other.body.token })).status, 404);
  assert.equal((await ctx.api('GET', `/documents/${docId}/download`)).status, 401);

  assert.equal((await ctx.api('DELETE', `/documents/${docId}`, { token: t })).status, 204);
  assert.equal((await ctx.api('GET', `/applications/${id}/documents`, { token: t })).body.documents.length, 0);
});
