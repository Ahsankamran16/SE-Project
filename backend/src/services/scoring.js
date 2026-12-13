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
const GAP_THRESHOLD = 60;

function scorePathway(profile, pathway, criteria) {
  let weighted = 0;
  let totalWeight = 0;
  const breakdown = [];
  for (const c of criteria) {
    const fit = FIT[c.key] ? Math.round(FIT[c.key](profile, pathway.requirements)) : 0;
    breakdown.push({ key: c.key, label: c.label, weight: c.weight, fit });
    weighted += c.weight * fit;
    totalWeight += c.weight;
  }
  const score = totalWeight === 0 ? 0 : Math.round((weighted / totalWeight) * 10) / 10;
  return {
    pathway_id: pathway.id, country: pathway.country, pathway: pathway.name, description: pathway.description,
    score, breakdown, gaps: breakdown.filter((b) => b.fit < GAP_THRESHOLD).map((b) => b.label),
  };
}

/**
 * @param profile validated customer profile
 * @param pathways [{id,country,name,description,requirements}]
 * @param criteria [{key,label,weight}] active criteria
 * @returns scored pathways sorted best first, one entry per country (the best pathway of that country)
 */
function rankDestinations(profile, pathways, criteria) {
  const scored = pathways.map((p) => scorePathway(profile, p, criteria)).sort((a, b) => b.score - a.score);
  const seen = new Set();
  return scored.filter((s) => (seen.has(s.country) ? false : seen.add(s.country)));
}

module.exports = { rankDestinations, scorePathway };
