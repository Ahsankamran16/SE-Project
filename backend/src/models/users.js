const publicUser = (u) => u && { id: u.id, name: u.name, email: u.email, role: u.role, created_at: u.created_at };

module.exports = (db) => ({
  publicUser,
  findById: (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id),
  findByEmail: (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email),
  create({ name, email, passwordHash, role }) {
    const r = db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)').run(name, email, passwordHash, role);
    return db.prepare('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid);
  },
});
