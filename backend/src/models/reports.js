const toDto = (r) => r && ({
  id: r.id, application_id: r.application_id, content: JSON.parse(r.content_json),
  generated_by: r.generated_by, generated_at: r.generated_at, approved_by: r.approved_by, released_at: r.released_at,
});

module.exports = (db) => ({
  findByApplication: (appId) => toDto(db.prepare('SELECT * FROM reports WHERE application_id = ?').get(appId)),
  /** Create or replace the draft report. Never overwrites a released one (caller checks). */
  upsertDraft(appId, content, generatedBy) {
    db.prepare(`INSERT INTO reports(application_id,content_json,generated_by) VALUES (?,?,?)
                ON CONFLICT(application_id) DO UPDATE SET content_json = excluded.content_json,
                  generated_by = excluded.generated_by, generated_at = datetime('now')
                WHERE released_at IS NULL`).run(appId, JSON.stringify(content), generatedBy);
    return this.findByApplication(appId);
  },
  release: (appId, approverId) =>
    db.prepare(`UPDATE reports SET approved_by = ?, released_at = datetime('now') WHERE application_id = ? AND released_at IS NULL`)
      .run(approverId, appId).changes === 1,
  assessmentFor: (appId) =>
    db.prepare(`SELECT a.score, a.comments, a.recommendation, a.updated_at, u.name AS reviewer_name
                FROM assessments a JOIN users u ON u.id = a.reviewer_id WHERE a.application_id = ?`).get(appId),
});
