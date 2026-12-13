module.exports = (db) => ({
  record({ applicationId, customerId, amountCents, currency, method, status, reference }) {
    const r = db.prepare(`INSERT INTO payments(application_id,customer_id,amount_cents,currency,method,status,reference)
                          VALUES (?,?,?,?,?,?,?)`).run(applicationId, customerId, amountCents, currency, method, status, reference);
    return db.prepare('SELECT * FROM payments WHERE id = ?').get(r.lastInsertRowid);
  },
  latestConfirmed: (appId) =>
    db.prepare(`SELECT * FROM payments WHERE application_id = ? AND status = 'confirmed' ORDER BY id DESC LIMIT 1`).get(appId),
});
