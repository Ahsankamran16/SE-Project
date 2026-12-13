const { conflict, forbidden, notFound } = require('../middleware/errors');
const { getVisibleApplication } = require('../services/access');
const { buildReportContent } = require('../services/reportBuilder');

/** Reviewer: (re)generate the draft report with the top-3 places. Not visible to the customer yet. */
function generate(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  if (!['submitted', 'in_review'].includes(application.status)) throw conflict(`Cannot generate a report for an application in status "${application.status}"`, 'INVALID_STATUS');
  if (models.reports.findByApplication(application.id)?.released_at) throw conflict('Report is already released and can no longer be changed', 'ALREADY_RELEASED');

  const report = models.db.transaction(() => {
    if (application.status === 'submitted') models.applications.transition(application.id, ['submitted'], 'in_review', { reviewer_id: req.user.id });
    return models.reports.upsertDraft(application.id, buildReportContent(application, models), req.user.id);
  })();
  res.status(201).json({ report });
}

/**
 * RELEASE GATE: a customer receives the report only after a reviewer released it.
 * Before that the customer gets 403 REPORT_NOT_RELEASED (same answer whether or not a draft exists).
 */
function get(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  const report = models.reports.findByApplication(application.id);
  const isCustomer = req.user.role === 'customer';
  if (isCustomer && !report?.released_at) throw forbidden('Your report has not been released yet. It is released after an assessor reviews it.');
  if (!report) throw notFound('No report has been generated for this application yet');
  res.json({ report, assessment: models.reports.assessmentFor(application.id) || null });
}

/** Reviewer approval: requires a generated report AND a reviewer assessment score. */
function release(req, res) {
  const { models } = req.app.locals;
  const application = getVisibleApplication(req);
  if (application.status !== 'in_review') throw conflict(`Only applications in review can be released (status: ${application.status})`, 'INVALID_STATUS');
  if (!models.reports.findByApplication(application.id)) throw conflict('Generate the report before releasing it', 'REPORT_REQUIRED');
  if (!models.reports.assessmentFor(application.id)) throw conflict('Record the assessment and score before releasing the report', 'ASSESSMENT_REQUIRED');

  models.db.transaction(() => {
    if (!models.reports.release(application.id, req.user.id)) throw conflict('Report is already released', 'ALREADY_RELEASED');
    models.applications.transition(application.id, ['in_review'], 'released', { reviewer_id: req.user.id });
  })();
  res.json({ report: models.reports.findByApplication(application.id), application: models.applications.findById(application.id) });
}

module.exports = { generate, get, release };
