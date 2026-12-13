/** Read access to score configuration. The Business Owner config API (T-B3) writes to these tables. */
module.exports = (db) => ({
  activeCriteria: () => db.prepare('SELECT key,label,weight FROM score_criteria WHERE active = 1 ORDER BY id').all(),
  activePathways: () =>
    db.prepare('SELECT id,country,name,description,requirements_json FROM pathways WHERE active = 1 ORDER BY id').all()
      .map(({ requirements_json, ...p }) => ({ ...p, requirements: JSON.parse(requirements_json) })),
});
