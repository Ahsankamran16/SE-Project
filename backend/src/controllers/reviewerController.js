// Reviewer API (T-E3, FR-REV): work queue, claim, review data, assessment score, reject.
// Report generation and release live in reportController (T-C6).
const { badRequest, conflict } = require('../middleware/errors');
const { getVisibleApplication } = require('../services/access');
const { validateProfile } = require('../services/profileRules');

const QUEUE_SCOPES = ['waiting', 'mine', 'done'];
const MAX_TEXT = 2000;

/**
 * A reviewer may work on an application that is waiting (submitted) or that they have claimed.
 * Throws 409 for finished applications and for applications claimed by another reviewer.
 */
function assertWorkable(application, user) {
  if (application.status === 'released') throw conflict('The report is already released; the assessment is final', 'ALREADY_RELEASED');
  if (application.status === 'rejected') throw conflict('This application was rejected', 'ALREADY_REJECTED');
  if (!['submitted', 'in_review'].includes(application.status)) throw conflict(`Cannot review an application in status "${application.status}"`, 'INVALID_STATUS');
  if (application.status === 'in_review' && application.reviewer_id && application.reviewer_id !== user.id) {
    throw conflict('Another reviewer is already working on this application', 'ASSIGNED_TO_OTHER');
  }
}

function optionalText(value, field, errors) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') { errors.push({ field, message: 'must be a string' }); return ''; }
  if (value.length > MAX_TEXT) errors.push({ field, message: `must be at most ${MAX_TEXT} characters` });
  return value.trim();
}

/** GET /reviewer/queue?scope=waiting|mine|done */
function queue(req, res) {
  const { models } = req.app.locals;
  const scope = req.query.scope ?? 'waiting';
  if (!QUEUE_SCOPES.includes(scope)) throw badRequest('Validation failed', [{ field: 'scope', message: `must be one of: ${QUEUE_SCOPES.join(', ')}` }]);
  const counts = Object.fromEntries(QUEUE_SCOPES.map((s) => [s, models.assessments.queue(s, req.user.id).length]));
  res.json({ scope, counts, applications: models.assessments.queue(scope, req.user.id) });
}

/** POST /applications/:id/claim : take a waiting application into review. Repeating it is harmless. */
function claim(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  assertWorkable(application, req.user);
  if (application.status === 'submitted'
      && !models.applications.transition(application.id, ['submitted'], 'in_review', { reviewer_id: req.user.id })) {
    throw conflict('Another reviewer claimed this application first', 'ASSIGNED_TO_OTHER');
  }
  res.json({ application: models.applications.findById(application.id) });
}

/** GET /applications/:id/review : everything a reviewer needs on one screen (reviewer and owner). */
function reviewData(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  const report = models.reports.findByApplication(application.id) || null;
  const assessment = models.assessments.findByApplication(application.id) || null;
  const documents = models.documents.listByApplication(application.id);
  const profileIssues = validateProfile(application.profile, { complete: true });

  const isReviewer = req.user.role === 'reviewer';
  const workable = ['submitted', 'in_review'].includes(application.status)
    && (application.status === 'submitted' || application.reviewer_id === req.user.id);
  res.json({
    application,
    documents,
    payment: models.payments.latestConfirmed(application.id) || null,
    assessment,
    report,
    checks: {
      profile_complete: profileIssues.length === 0,
      profile_issues: profileIssues,
      document_count: documents.length,
      document_types: [...new Set(documents.map((d) => d.doc_type))],
      payment_confirmed: Boolean(models.payments.latestConfirmed(application.id)),
    },
    actions: {
      can_claim: isReviewer && application.status === 'submitted',
      can_assess: isReviewer && workable,
      can_generate_report: isReviewer && workable,
      can_release: isReviewer && application.status === 'in_review' && application.reviewer_id === req.user.id
        && Boolean(report) && Boolean(assessment),
      can_reject: isReviewer && workable,
    },
  });
}

/** GET /applications/:id/assessment (reviewer and owner) */
function getAssessment(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  res.json({ assessment: models.assessments.findByApplication(application.id) || null });
}

/** PUT /applications/:id/assessment {score 0-100, comments?, recommendation?} : record or update the score. */
function saveAssessment(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  const body = req.body || {};
  const errors = [];
  const { score } = body;
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) errors.push({ field: 'score', message: 'must be a number from 0 to 100' });
  const comments = optionalText(body.comments, 'comments', errors);
  const recommendation = optionalText(body.recommendation, 'recommendation', errors);
  if (errors.length) throw badRequest('Validation failed', errors);
  assertWorkable(application, req.user);

  const assessment = models.db.transaction(() => {
    if (application.status === 'submitted'
        && !models.applications.transition(application.id, ['submitted'], 'in_review', { reviewer_id: req.user.id })) {
      throw conflict('Another reviewer claimed this application first', 'ASSIGNED_TO_OTHER');
    }
    return models.assessments.upsert(application.id, req.user.id, { score: Math.round(score * 10) / 10, comments, recommendation });
  })();
  res.json({ assessment, application: models.applications.findById(application.id) });
}

/** POST /applications/:id/reject {reason} : close the application without a report. */
function reject(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  const body = req.body || {};
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 10 || reason.length > MAX_TEXT) throw badRequest('Validation failed', [{ field: 'reason', message: `must be 10 to ${MAX_TEXT} characters` }]);
  assertWorkable(application, req.user);

  if (!models.applications.transition(application.id, [application.status], 'rejected', { reviewer_id: req.user.id, rejection_reason: reason })) {
    throw conflict('The application changed while you were working on it; reload and try again', 'STALE');
  }
  res.json({ application: models.applications.findById(application.id) });
}

module.exports = { queue, claim, reviewData, getAssessment, saveAssessment, reject, assertWorkable };
