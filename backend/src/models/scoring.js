/**
 * Score configuration. The engine reads active rows only (activeCriteria / activePathways);
 * the Business Owner config API (T-B3) uses the all* readers and the writers below.
 */
const flag = (row) => ({ ...row, active: Boolean(row.active) });
const toPathway = ({ requirements_json, ...p }) => flag({ ...p, requirements: JSON.parse(requirements_json) });

module.exports = (db) => ({
  // Used by the scoring engine and report builder
  activeCriteria: () => db.prepare('SELECT key,label,weight FROM score_criteria WHERE active = 1 ORDER BY id').all(),
  activePathways: () =>
    db.prepare('SELECT id,country,name,description,requirements_json FROM pathways WHERE active = 1 ORDER BY id').all()
      .map(({ requirements_json, ...p }) => ({ ...p, requirements: JSON.parse(requirements_json) })),

  // Used by the Business Owner config API (T-B3)
  allCriteria: () => db.prepare('SELECT id,key,label,weight,active FROM score_criteria ORDER BY id').all().map(flag),
  allPathways: () =>
    db.prepare('SELECT id,country,name,description,requirements_json,active FROM pathways ORDER BY id').all().map(toPathway),
  findPathway(id) {
    const row = db.prepare('SELECT id,country,name,description,requirements_json,active FROM pathways WHERE id = ?').get(id);
    return row ? toPathway(row) : undefined;
  },
  pathwayExists: (country, name, exceptId = 0) =>
    Boolean(db.prepare('SELECT 1 FROM pathways WHERE lower(country) = lower(?) AND lower(name) = lower(?) AND id <> ?').get(country, name, exceptId)),

  /** updates: [{key, weight?, label?, active?}]; all applied together or not at all. */
  updateCriteria(updates) {
    db.transaction(() => {
      for (const u of updates) {
        const cur = db.prepare('SELECT label,weight,active FROM score_criteria WHERE key = ?').get(u.key);
        db.prepare('UPDATE score_criteria SET label = ?, weight = ?, active = ? WHERE key = ?').run(
          u.label ?? cur.label, u.weight ?? cur.weight, u.active === undefined ? cur.active : (u.active ? 1 : 0), u.key);
      }
    })();
  },
  createPathway({ country, name, description = '', requirements, active = true }) {
    const r = db.prepare('INSERT INTO pathways(country,name,description,requirements_json,active) VALUES (?,?,?,?,?)')
      .run(country, name, description, JSON.stringify(requirements), active ? 1 : 0);
    return db.prepare('SELECT id,country,name,description,requirements_json,active FROM pathways WHERE id = ?').get(r.lastInsertRowid);
  },
  updatePathway(id, changes) {
    const cur = db.prepare('SELECT country,name,description,requirements_json,active FROM pathways WHERE id = ?').get(id);
    db.prepare('UPDATE pathways SET country = ?, name = ?, description = ?, requirements_json = ?, active = ? WHERE id = ?').run(
      changes.country ?? cur.country, changes.name ?? cur.name, changes.description ?? cur.description,
      changes.requirements ? JSON.stringify(changes.requirements) : cur.requirements_json,
      changes.active === undefined ? cur.active : (changes.active ? 1 : 0), id);
  },
});
