const { badRequest, conflict, notFound } = require('../middleware/errors');
const { validatePathway, validateCriteriaUpdate } = require('../services/scoreConfigRules');

// Business Owner only (BR-05). Changes apply to reports generated afterwards; released reports keep their stored content.

const pathwayFor = (req) => {
  const id = req.params.id;
  const p = /^\d+$/.test(id) ? req.app.locals.models.scoring.findPathway(Number(id)) : undefined;
  if (!p) throw notFound('Pathway not found');
  return p;
};

function get(req, res) {
  const { scoring } = req.app.locals.models;
  res.json({ criteria: scoring.allCriteria(), pathways: scoring.allPathways() });
}

function updateCriteria(req, res) {
  const { scoring } = req.app.locals.models;
  const { errors, updates } = validateCriteriaUpdate(req.body, scoring.allCriteria());
  if (errors.length) throw badRequest('Validation failed', errors);
  scoring.updateCriteria(updates);
  res.json({ criteria: scoring.allCriteria() });
}

function createPathway(req, res) {
  const { scoring } = req.app.locals.models;
  const { errors, value } = validatePathway(req.body);
  if (errors.length) throw badRequest('Validation failed', errors);
  if (scoring.pathwayExists(value.country, value.name)) throw conflict('A pathway with this country and name already exists', 'PATHWAY_EXISTS');
  const row = scoring.createPathway(value);
  res.status(201).json({ pathway: scoring.findPathway(row.id) });
}

function updatePathway(req, res) {
  const { scoring } = req.app.locals.models;
  const current = pathwayFor(req);
  const { errors, value } = validatePathway(req.body, { partial: true });
  if (errors.length) throw badRequest('Validation failed', errors);
  if (scoring.pathwayExists(value.country ?? current.country, value.name ?? current.name, current.id)) {
    throw conflict('A pathway with this country and name already exists', 'PATHWAY_EXISTS');
  }
  scoring.updatePathway(current.id, value);
  res.json({ pathway: scoring.findPathway(current.id) });
}

module.exports = { get, updateCriteria, createPathway, updatePathway };
