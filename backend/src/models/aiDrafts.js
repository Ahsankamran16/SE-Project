module.exports = (db) => ({
  find(appId) {
    const r = db.prepare('SELECT draft_json, generated_by, generated_at FROM ai_drafts WHERE application_id = ?').get(appId);
    return r ? { ...JSON.parse(r.draft_json), generated_by: r.generated_by, generated_at: r.generated_at } : null;
  },
  save(appId, draft, userId) {
    db.prepare(`INSERT INTO ai_drafts(application_id,draft_json,generated_by) VALUES (?,?,?)
                ON CONFLICT(application_id) DO UPDATE SET draft_json = excluded.draft_json,
                  generated_by = excluded.generated_by, generated_at = datetime('now')`)
      .run(appId, JSON.stringify(draft), userId);
    return this.find(appId);
  },
});
