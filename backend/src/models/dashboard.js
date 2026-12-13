const STATUSES = ['draft', 'paid', 'submitted', 'in_review', 'released', 'rejected'];
const zeroCounts = () => Object.fromEntries(STATUSES.map((s) => [s, 0]));

module.exports = (db) => ({
  customer(customerId) {
    const by = zeroCounts();
    for (const r of db.prepare('SELECT status, COUNT(*) c FROM applications WHERE customer_id = ? GROUP BY status').all(customerId)) by[r.status] = r.c;
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    const recent = db.prepare(`SELECT id,title,status,updated_at FROM applications WHERE customer_id = ? ORDER BY updated_at DESC, id DESC LIMIT 5`).all(customerId);
    return { total_applications: total, by_status: by, reports_available: by.released, recent_applications: recent };
  },

  reviewer(reviewerId) {
    const n = (sql, ...p) => db.prepare(sql).get(...p).c;
    return {
      waiting_in_queue: n(`SELECT COUNT(*) c FROM applications WHERE status = 'submitted'`),
      my_in_review: n(`SELECT COUNT(*) c FROM applications WHERE status = 'in_review' AND reviewer_id = ?`, reviewerId),
      my_completed: n(`SELECT COUNT(*) c FROM applications WHERE status IN ('released','rejected') AND reviewer_id = ?`, reviewerId),
      my_assessments_scored: n('SELECT COUNT(*) c FROM assessments WHERE reviewer_id = ?', reviewerId),
      queue: db.prepare(`SELECT a.id, a.title, a.submitted_at, u.name AS customer_name FROM applications a
                         JOIN users u ON u.id = a.customer_id WHERE a.status = 'submitted' ORDER BY a.submitted_at LIMIT 10`).all(),
    };
  },

  /** "done" = released or rejected; "in process" = submitted or in review. */
  owner(feeCents) {
    const by = zeroCounts();
    for (const r of db.prepare('SELECT status, COUNT(*) c FROM applications GROUP BY status').all()) by[r.status] = r.c;
    const paid = db.prepare(`SELECT COUNT(*) c, COALESCE(SUM(amount_cents),0) s FROM payments WHERE status = 'confirmed'`).get();
    const customers = db.prepare(`SELECT COUNT(*) c FROM users WHERE role = 'customer'`).get().c;
    const avg = db.prepare('SELECT AVG(score) a FROM assessments').get().a;
    return {
      assessments_done: by.released + by.rejected,
      assessments_in_process: by.submitted + by.in_review,
      awaiting_submission: by.draft + by.paid,
      by_status: by,
      total_customers: customers,
      payments_confirmed: paid.c,
      revenue_cents: paid.s,
      average_reviewer_score: avg === null ? null : Math.round(avg * 10) / 10,
      assessment_fee_cents: feeCents,
    };
  },
});
