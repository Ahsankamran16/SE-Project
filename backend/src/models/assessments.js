// Reviewer assessments: one row per application (T-E3).
const SELECT = `SELECT s.id, s.application_id, s.reviewer_id, u.name AS reviewer_name, s.score, s.comments,
                       s.recommendation, s.created_at, s.updated_at
                FROM assessments s JOIN users u ON u.id = s.reviewer_id`;

module.exports = (db) => ({
  findByApplication: (appId) => db.prepare(`${SELECT} WHERE s.application_id = ?`).get(appId),

  /** Create the assessment, or replace the score and notes of the existing one. */
  upsert(appId, reviewerId, { score, comments, recommendation }) {
    db.prepare(`INSERT INTO assessments(application_id,reviewer_id,score,comments,recommendation) VALUES (?,?,?,?,?)
                ON CONFLICT(application_id) DO UPDATE SET reviewer_id = excluded.reviewer_id, score = excluded.score,
                  comments = excluded.comments, recommendation = excluded.recommendation, updated_at = datetime('now')`)
      .run(appId, reviewerId, score, comments, recommendation);
    return this.findByApplication(appId);
  },

  /**
   * Reviewer work list.
   * waiting: submitted and not claimed yet (oldest first)
   * mine:    in review and assigned to this reviewer
   * done:    released or rejected by this reviewer
   */
  queue(scope, reviewerId) {
    const where = {
      waiting: `a.status = 'submitted'`,
      mine: `a.status = 'in_review' AND a.reviewer_id = @reviewerId`,
      done: `a.status IN ('released','rejected') AND a.reviewer_id = @reviewerId`,
    }[scope];
    const order = scope === 'waiting' ? 'a.submitted_at, a.id' : 'a.updated_at DESC, a.id DESC';
    return db.prepare(`SELECT a.id, a.title, a.status, a.submitted_at, a.updated_at, a.reviewer_id,
                              u.name AS customer_name, u.email AS customer_email,
                              (SELECT COUNT(*) FROM documents d WHERE d.application_id = a.id) AS document_count,
                              s.score AS assessment_score,
                              EXISTS(SELECT 1 FROM reports r WHERE r.application_id = a.id) AS has_report
                       FROM applications a
                       JOIN users u ON u.id = a.customer_id
                       LEFT JOIN assessments s ON s.application_id = a.id
                       WHERE ${where} ORDER BY ${order}`)
      .all({ reviewerId })
      .map((r) => ({ ...r, has_report: Boolean(r.has_report) }));
  },
});
