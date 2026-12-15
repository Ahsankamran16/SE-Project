// Default scoring engine: weighted fit of a profile against each pathway's requirements.
// Written so the report endpoint (T-C6) works end to end. Alhassan (T-B3) owns this module and can replace
// it, as long as rankDestinations() keeps the same inputs and output shape.
const { EDUCATION_LEVELS, LANGUAGE_LEVELS } = require('./profileRules');

const clamp = (n) => Math.max(0, Math.min(100, n));
const ratio = (have, need) => (need <= 0 ? 100 : clamp((have / need) * 100));

// Each fit function returns 0..100.
const FIT = {
  age(p, r) {
    const [lo, hi] = r.ideal_age;
    if (p.age >= lo && p.age <= hi) return 100;
    return clamp(100 - 10 * (p.age < lo ? lo - p.age : p.age - hi));
  },
  education: (p, r) => ratio(EDUCATION_LEVELS.indexOf(p.education_level), EDUCATION_LEVELS.indexOf(r.education)),
  experience: (p, r) => ratio(p.years_experience, r.experience_years),
  language: (p, r) => ratio(LANGUAGE_LEVELS.indexOf(p.language_level), LANGUAGE_LEVELS.indexOf(r.language)),
  funds: (p, r) => ratio(p.savings_usd, r.funds_usd),
  occupation(p, r) {
    const occ = String(p.occupation || '').toLowerCase();
    return r.in_demand.some((k) => occ.includes(k)) ? 100 : 40;
  },
};
// Tie-breaker (DEF-03): fit is capped at 100, so strong profiles tie. "Surplus" measures how far the profile goes
// beyond each requirement (1 = just meets it, up to 2 = double or more). It is used only to order equal scores.
const surplus = (have, need) => (need <= 0 ? 2 : Math.min(2, have / need));
const SURPLUS = {
  age(p, r, fit) {
    if (fit < 100) return fit / 100;
    const [lo, hi] = r.ideal_age;
    const half = (hi - lo) / 2 || 1;
    return 1 + (1 - Math.min(1, Math.abs(p.age - (lo + hi) / 2) / half));
  },
  education: (p, r) => surplus(EDUCATION_LEVELS.indexOf(p.education_level) + 1, EDUCATION_LEVELS.indexOf(r.education) + 1),
  experience: (p, r) => surplus(p.years_experience, r.experience_years),
  language: (p, r) => surplus(LANGUAGE_LEVELS.indexOf(p.language_level) + 1, LANGUAGE_LEVELS.indexOf(r.language) + 1),
  funds: (p, r) => surplus(p.savings_usd, r.funds_usd),
  occupation: (p, r, fit) => fit / 100,
};
const GAP_THRESHOLD = 60;

function scorePathway(profile, pathway, criteria) {
  let weighted = 0;
  let weightedSurplus = 0;
  let totalWeight = 0;
  const breakdown = [];
  for (const c of criteria) {
    const fit = FIT[c.key] ? Math.round(FIT[c.key](profile, pathway.requirements)) : 0;
    breakdown.push({ key: c.key, label: c.label, weight: c.weight, fit });
    weighted += c.weight * fit;
    weightedSurplus += c.weight * (SURPLUS[c.key] ? SURPLUS[c.key](profile, pathway.requirements, fit) : 0);
    totalWeight += c.weight;
  }
  const score = totalWeight === 0 ? 0 : Math.round((weighted / totalWeight) * 10) / 10;
  const margin = totalWeight === 0 ? 0 : Math.round((weightedSurplus / totalWeight) * 1000) / 1000;
  return {
    pathway_id: pathway.id, country: pathway.country, pathway: pathway.name, description: pathway.description,
    score, margin, breakdown, gaps: breakdown.filter((b) => b.fit < GAP_THRESHOLD).map((b) => b.label),
  };
}

/**
 * @param profile validated customer profile
 * @param pathways [{id,country,name,description,requirements}]
 * @param criteria [{key,label,weight}] active criteria
 * @returns scored pathways sorted best first, one entry per country (the best pathway of that country)
 */
function rankDestinations(profile, pathways, criteria) {
  // Equal scores are ordered by margin above the requirements (DEF-03), then by country name so the order is stable.
  const scored = pathways.map((p) => scorePathway(profile, p, criteria))
    .sort((a, b) => b.score - a.score || b.margin - a.margin || a.country.localeCompare(b.country));
  const seen = new Set();
  return scored.filter((s) => (seen.has(s.country) ? false : seen.add(s.country)));
}

module.exports = { rankDestinations, scorePathway };
