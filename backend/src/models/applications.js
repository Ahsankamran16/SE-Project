const SELECT = `SELECT a.*, u.name AS customer_name, u.email AS customer_email
                FROM applications a JOIN users u ON u.id = a.customer_id`;

const toDto = (r) => {
  if (!r) return r;
  const { profile_json, ...rest } = r;
  return { ...rest, profile: JSON.parse(profile_json) };
};

module.exports = (db) => ({
  create({ customerId, title, profile }) {
    const r = db.prepare('INSERT INTO applications(customer_id,title,profile_json) VALUES (?,?,?)')
      .run(customerId, title, JSON.stringify(profile));
    return this.findById(r.lastInsertRowid);
  },
  findById: (id) => toDto(db.prepare(`${SELECT} WHERE a.id = ?`).get(id)),

  listByCustomer(customerId, status) {
    const sql = `${SELECT} WHERE a.customer_id = ? ${status ? 'AND a.status = ?' : ''} ORDER BY a.id DESC`;
    return db.prepare(sql).all(...(status ? [customerId, status] : [customerId])).map(toDto);
  },
  /** Staff (reviewer / owner) never see unpaid drafts. */
  listForStaff(status) {
    const sql = `${SELECT} WHERE a.status NOT IN ('draft','paid') ${status ? 'AND a.status = ?' : ''} ORDER BY a.id DESC`;
    return db.prepare(sql).all(...(status ? [status] : [])).map(toDto);
  },

  update(id, { title, profile }) {
    db.prepare(`UPDATE applications SET title = ?, profile_json = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(title, JSON.stringify(profile), id);
    return this.findById(id);
  },

  /** Atomic status change. Returns false if the application was not in one of the `from` statuses. */
  transition(id, from, to, extra = {}) {
    const sets = ['status = ?', `updated_at = datetime('now')`];
    const vals = [to];
    for (const [k, v] of Object.entries(extra)) { sets.push(`${k} = ?`); vals.push(v); }
    const sql = `UPDATE applications SET ${sets.join(', ')} WHERE id = ? AND status IN (${from.map(() => '?').join(',')})`;
    return db.prepare(sql).run(...vals, id, ...from).changes === 1;
  },
});
