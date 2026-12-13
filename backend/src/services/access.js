const { notFound } = require('../middleware/errors');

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

module.exports = { getVisibleApplication, nowSql };
