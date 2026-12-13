const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

/** Add columns introduced after a local database file was first created. */
function migrate(db) {
  const appCols = db.prepare('PRAGMA table_info(applications)').all().map((c) => c.name);
  if (!appCols.includes('rejection_reason')) db.exec('ALTER TABLE applications ADD COLUMN rejection_reason TEXT');
}

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  migrate(db);
  return db;
}

module.exports = { openDb };
