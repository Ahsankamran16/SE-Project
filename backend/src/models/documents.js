module.exports = (db) => ({
  add({ applicationId, docType, originalName, storedName, mimeType, sizeBytes }) {
    const r = db.prepare(`INSERT INTO documents(application_id,doc_type,original_name,stored_name,mime_type,size_bytes)
                          VALUES (?,?,?,?,?,?)`).run(applicationId, docType, originalName, storedName, mimeType, sizeBytes);
    return this.findById(r.lastInsertRowid);
  },
  findById: (id) => db.prepare('SELECT * FROM documents WHERE id = ?').get(id),
  listByApplication: (appId) =>
    db.prepare('SELECT id, application_id, doc_type, original_name, mime_type, size_bytes, uploaded_at FROM documents WHERE application_id = ? ORDER BY id')
      .all(appId),
  countByApplication: (appId) => db.prepare('SELECT COUNT(*) c FROM documents WHERE application_id = ?').get(appId).c,
  remove: (id) => db.prepare('DELETE FROM documents WHERE id = ?').run(id),
});
