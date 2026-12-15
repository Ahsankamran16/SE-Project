// Validation for the Business Owner score configuration (T-B3). Returns {errors, value}; errors is [{field, message}].
const { EDUCATION_LEVELS, LANGUAGE_LEVELS } = require('./profileRules');

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const MAX_WEIGHT = 1000;
const REQUIREMENT_KEYS = ['ideal_age', 'education', 'experience_years', 'language', 'funds_usd', 'in_demand'];

/** The pathway requirements read by services/scoring.js. in_demand keywords are lower-cased because scoring compares in lower case. */
function validateRequirements(r) {
  const errors = [];
  const add = (field, message) => errors.push({ field: `requirements.${field}`, message });
  if (!isObj(r)) return { errors: [{ field: 'requirements', message: 'must be an object' }] };
  for (const k of Object.keys(r)) if (!REQUIREMENT_KEYS.includes(k)) add(k, 'is not a known requirement');

  const age = r.ideal_age;
  if (!Array.isArray(age) || age.length !== 2 || !age.every(isNum) || age[0] < 16 || age[1] > 80 || age[0] > age[1]) {
    add('ideal_age', 'must be [min, max] with 16 <= min <= max <= 80');
  }
  if (!EDUCATION_LEVELS.includes(r.education)) add('education', `must be one of: ${EDUCATION_LEVELS.join(', ')}`);
  if (!isNum(r.experience_years) || r.experience_years < 0 || r.experience_years > 60) add('experience_years', 'must be a number between 0 and 60');
  if (!LANGUAGE_LEVELS.includes(r.language)) add('language', `must be one of: ${LANGUAGE_LEVELS.join(', ')}`);
  if (!isNum(r.funds_usd) || r.funds_usd < 0 || r.funds_usd > 10000000) add('funds_usd', 'must be a number between 0 and 10,000,000');
  const kw = r.in_demand;
  if (!Array.isArray(kw) || kw.length < 1 || kw.length > 30 || !kw.every((k) => isStr(k) && k.trim().length <= 40)) {
    add('in_demand', 'must be a list of 1 to 30 keywords, each 1 to 40 characters');
  }
  if (errors.length) return { errors };
  return {
    errors,
    value: {
      ideal_age: r.ideal_age, education: r.education, experience_years: r.experience_years, language: r.language,
      funds_usd: r.funds_usd, in_demand: [...new Set(kw.map((k) => k.trim().toLowerCase()))],
    },
  };
}

/** body for POST (partial=false) or PATCH (partial=true) of a pathway. */
function validatePathway(body, { partial = false } = {}) {
  const errors = [];
  const value = {};
  if (!isObj(body)) return { errors: [{ field: 'body', message: 'must be a JSON object' }] };
  const known = ['country', 'name', 'description', 'requirements', 'active'];
  for (const k of Object.keys(body)) if (!known.includes(k)) errors.push({ field: k, message: 'is not a known field' });

  const text = (field, min, max, required) => {
    if (body[field] === undefined) { if (required && !partial) errors.push({ field, message: 'is required' }); return; }
    const v = body[field];
    if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max) {
      errors.push({ field, message: `must be ${min === 0 ? 'at most' : `${min} to`} ${max} characters` });
    } else value[field] = v.trim();
  };
  text('country', 2, 80, true);
  text('name', 2, 120, true);
  text('description', 0, 1000, false);
  if (body.requirements === undefined) {
    if (!partial) errors.push({ field: 'requirements', message: 'is required' });
  } else {
    const r = validateRequirements(body.requirements);
    if (r.errors.length) errors.push(...r.errors); else value.requirements = r.value;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') errors.push({ field: 'active', message: 'must be true or false' });
    else value.active = body.active;
  }
  if (partial && !errors.length && Object.keys(value).length === 0) errors.push({ field: 'body', message: 'must contain at least one field to change' });
  return { errors, value };
}

/**
 * body = {criteria: [{key, weight?, label?, active?}]}; only existing criteria can be changed (each key has a fit rule in scoring.js).
 * existing = rows of score_criteria with active as boolean. Checks the resulting configuration is usable.
 */
function validateCriteriaUpdate(body, existing) {
  const errors = [];
  if (!isObj(body) || !Array.isArray(body.criteria) || body.criteria.length === 0) {
    return { errors: [{ field: 'criteria', message: 'must be a non-empty list' }] };
  }
  const byKey = new Map(existing.map((c) => [c.key, c]));
  const seen = new Set();
  const updates = [];
  body.criteria.forEach((item, i) => {
    const at = (f) => `criteria[${i}].${f}`;
    if (!isObj(item)) { errors.push({ field: `criteria[${i}]`, message: 'must be an object' }); return; }
    for (const k of Object.keys(item)) if (!['key', 'weight', 'label', 'active'].includes(k)) errors.push({ field: at(k), message: 'is not a known field' });
    if (!byKey.has(item.key)) { errors.push({ field: at('key'), message: `must be one of: ${[...byKey.keys()].join(', ')}` }); return; }
    if (seen.has(item.key)) { errors.push({ field: at('key'), message: 'is listed twice' }); return; }
    seen.add(item.key);
    const u = { key: item.key };
    if (item.weight !== undefined) {
      if (!isNum(item.weight) || item.weight < 0 || item.weight > MAX_WEIGHT) errors.push({ field: at('weight'), message: `must be a number between 0 and ${MAX_WEIGHT}` });
      else u.weight = item.weight;
    }
    if (item.label !== undefined) {
      if (!isStr(item.label) || item.label.trim().length > 60) errors.push({ field: at('label'), message: 'must be 1 to 60 characters' });
      else u.label = item.label.trim();
    }
    if (item.active !== undefined) {
      if (typeof item.active !== 'boolean') errors.push({ field: at('active'), message: 'must be true or false' });
      else u.active = item.active;
    }
    if (u.weight === undefined && u.label === undefined && u.active === undefined) errors.push({ field: `criteria[${i}]`, message: 'must change weight, label or active' });
    updates.push(u);
  });
  if (errors.length) return { errors };

  const merged = existing.map((c) => ({ ...c, ...(updates.find((u) => u.key === c.key) || {}) }));
  const active = merged.filter((c) => c.active);
  if (active.length === 0 || active.reduce((s, c) => s + c.weight, 0) <= 0) {
    return { errors: [{ field: 'criteria', message: 'at least one criterion must stay active with a weight above 0' }] };
  }
  return { errors, updates };
}

module.exports = { validateRequirements, validatePathway, validateCriteriaUpdate, REQUIREMENT_KEYS };
