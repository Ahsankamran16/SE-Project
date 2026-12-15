const crypto = require('crypto');
const { badRequest, conflict, HttpError } = require('../middleware/errors');
const { getVisibleApplication, nowSql } = require('../services/access');
const { validateProfile } = require('../services/profileRules');

const EDITABLE = ['draft', 'paid'];
const TITLE_MAX = 120;
const titleOk = (t) => typeof t === 'string' && t.trim().length >= 3 && t.trim().length <= TITLE_MAX;
const STATUSES = ['draft', 'paid', 'submitted', 'in_review', 'released', 'rejected'];
const PAYMENT_METHODS = ['card', 'bank_transfer', 'wallet'];
const DECLINE_TEST_CARD = '0002'; // simulated: card_last4 "0002" is always declined

// Customer-only routes (requireRole('customer')): visibility already limits the caller to their own applications.
const ownApplication = (req) => getVisibleApplication(req);

function create(req, res) {
  const { models } = req.app.locals;
  const { title, profile = {} } = req.body || {};
  const errors = validateProfile(profile);
  if (!titleOk(title)) errors.unshift({ field: 'title', message: `must be 3 to ${TITLE_MAX} characters` });
  if (errors.length) throw badRequest('Validation failed', errors);
  res.status(201).json({ application: models.applications.create({ customerId: req.user.id, title: title.trim(), profile }) });
}

function list(req, res) {
  const { models } = req.app.locals;
  const { status } = req.query;
  if (status !== undefined && !STATUSES.includes(status)) throw badRequest('Validation failed', [{ field: 'status', message: `must be one of: ${STATUSES.join(', ')}` }]);
  const apps = req.user.role === 'customer'
    ? models.applications.listByCustomer(req.user.id, status)
    : models.applications.listForStaff(status);
  res.json({ applications: apps });
}

function get(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  res.json({
    application,
    documents: models.documents.listByApplication(application.id),
    payment: models.payments.latestConfirmed(application.id) || null,
    assessment: req.user.role === 'customer' ? undefined : models.reports.assessmentFor(application.id) || null,
    report_released: Boolean(models.reports.findByApplication(application.id)?.released_at),
  });
}

function update(req, res) {
  const { models } = req.app.locals;
  const application = ownApplication(req);
  if (!EDITABLE.includes(application.status)) throw conflict(`Application can no longer be edited (status: ${application.status})`, 'NOT_EDITABLE');
  const { title, profile } = req.body || {};
  const errors = profile !== undefined ? validateProfile(profile) : [];
  if (title !== undefined && !titleOk(title)) errors.unshift({ field: 'title', message: `must be 3 to ${TITLE_MAX} characters` });
  if (errors.length) throw badRequest('Validation failed', errors);
  res.json({
    application: models.applications.update(application.id, {
      title: title !== undefined ? title.trim() : application.title,
      profile: profile !== undefined ? { ...application.profile, ...profile } : application.profile,
    }),
  });
}

/** Simulated payment. No card data is stored; only the last 4 digits are accepted. */
function pay(req, res) {
  const { models, config } = req.app.locals;
  const application = ownApplication(req);
  const { method = 'card', card_last4 } = req.body || {};
  if (!PAYMENT_METHODS.includes(method)) throw badRequest('Validation failed', [{ field: 'method', message: `must be one of: ${PAYMENT_METHODS.join(', ')}` }]);
  if (method === 'card' && !/^\d{4}$/.test(String(card_last4 ?? ''))) throw badRequest('Validation failed', [{ field: 'card_last4', message: 'must be exactly 4 digits for card payments' }]);
  if (application.status !== 'draft') throw conflict('This application has already been paid', 'ALREADY_PAID');

  const base = { applicationId: application.id, customerId: req.user.id, amountCents: config.assessmentFeeCents, currency: config.currency, method };
  if (method === 'card' && String(card_last4) === DECLINE_TEST_CARD) {
    models.payments.record({ ...base, status: 'declined', reference: `SIM-${crypto.randomBytes(4).toString('hex').toUpperCase()}` });
    throw new HttpError(402, 'PAYMENT_DECLINED', 'Payment was declined. Try another payment method.');
  }
  const payment = models.db.transaction(() => {
    if (!models.applications.transition(application.id, ['draft'], 'paid')) throw conflict('This application has already been paid', 'ALREADY_PAID');
    return models.payments.record({ ...base, status: 'confirmed', reference: `SIM-${crypto.randomBytes(4).toString('hex').toUpperCase()}` });
  })();
  res.status(201).json({ payment, application: models.applications.findById(application.id) });
}

function submit(req, res) {
  const { models } = req.app.locals;
  const application = ownApplication(req);
  if (application.status === 'draft') throw new HttpError(402, 'PAYMENT_REQUIRED', 'Payment must be confirmed before submitting');
  if (application.status !== 'paid') throw conflict(`Application already submitted (status: ${application.status})`, 'ALREADY_SUBMITTED');

  const errors = validateProfile(application.profile, { complete: true });
  if (models.documents.countByApplication(application.id) === 0) errors.push({ field: 'documents', message: 'at least one supporting document is required' });
  if (errors.length) throw new HttpError(422, 'INCOMPLETE_APPLICATION', 'Application is incomplete', errors);

  if (!models.applications.transition(application.id, ['paid'], 'submitted', { submitted_at: nowSql() })) throw conflict('Application already submitted', 'ALREADY_SUBMITTED');
  res.json({ application: models.applications.findById(application.id) });
}

module.exports = { create, list, get, update, pay, submit };
