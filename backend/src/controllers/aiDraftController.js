// Optional AI draft (FR-AI). Reviewer generates it; reviewer and owner can read it. Customers have no access.
const { getVisibleApplication, assertWorkable } = require('../services/access');
const { buildReportContent } = require('../services/reportBuilder');
const { createDraft, buildInput } = require('../services/aiDraft');

async function generate(req, res) {
  const { models, config } = req.app.locals;
  const application = getVisibleApplication(req);
  assertWorkable(application, req.user); // not for finished applications or ones another reviewer claimed
  const top = buildReportContent(application, models).top_places;
  const input = buildInput(application, top, models.documents.listByApplication(application.id));
  const draft = await createDraft(input, config);
  res.status(201).json({ draft: models.aiDrafts.save(application.id, draft, req.user.id) });
}

function get(req, res) {
  const application = getVisibleApplication(req);
  res.json({ draft: req.app.locals.models.aiDrafts.find(application.id) });
}

module.exports = { generate, get };
