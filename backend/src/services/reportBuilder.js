const { rankDestinations } = require('./scoring');

const DISCLAIMER =
  'This report is an advisory assessment based on the information and evidence you supplied and on simplified ' +
  'scoring criteria. It is not legal or immigration advice and does not guarantee any visa outcome. ' +
  'Filing an application is outside the scope of this service.';

/** Build the draft report content for an application (before reviewer approval). */
function buildReportContent(application, models) {
  const criteria = models.scoring.activeCriteria();
  const ranked = rankDestinations(application.profile, models.scoring.activePathways(), criteria);
  const place = (s, i) => ({ rank: i + 1, ...s });
  return {
    application: { id: application.id, title: application.title },
    profile_summary: application.profile,
    scoring_basis: criteria,
    top_places: ranked.slice(0, 3).map(place),
    other_options: ranked.slice(3, 8).map((s, i) => place(s, i + 3)),
    disclaimer: DISCLAIMER,
  };
}

module.exports = { buildReportContent, DISCLAIMER };
