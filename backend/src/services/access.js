const { conflict, notFound } = require('../middleware/errors');

const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

/** Application the caller may see. Customers: own only. Staff: any application that is not an unpaid draft. */
function getVisibleApplication(req, id = req.params.id) {
  const app = Number.isInteger(Number(id)) ? req.app.locals.models.applications.findById(Number(id)) : null;
  if (!app) throw notFound('Application not found');
  if (req.user.role === 'customer') {
    if (app.customer_id !== req.user.id) throw notFound('Application not found');
  } else if (['draft', 'paid'].includes(app.status)) {
    throw notFound('Application not found');
  }
  return app;
}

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

module.exports = { getVisibleApplication, assertWorkable, nowSql };
