-- Relocation Pathway Assessment Platform: database schema (SQLite)
-- Application status workflow:
--   draft -> paid -> submitted -> in_review -> released | rejected

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('customer','business_owner','reviewer')),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS applications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id  INTEGER NOT NULL REFERENCES users(id),
  title        TEXT NOT NULL,
  profile_json TEXT NOT NULL DEFAULT '{}',
  status       TEXT NOT NULL DEFAULT 'draft'
               CHECK (status IN ('draft','paid','submitted','in_review','released','rejected')),
  reviewer_id  INTEGER REFERENCES users(id),
  rejection_reason TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  submitted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_applications_customer ON applications(customer_id);
CREATE INDEX IF NOT EXISTS idx_applications_status   ON applications(status);

CREATE TABLE IF NOT EXISTS documents (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  doc_type       TEXT NOT NULL,
  original_name  TEXT NOT NULL,
  stored_name    TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  size_bytes     INTEGER NOT NULL,
  uploaded_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_application ON documents(application_id);

CREATE TABLE IF NOT EXISTS payments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id),
  customer_id    INTEGER NOT NULL REFERENCES users(id),
  amount_cents   INTEGER NOT NULL,
  currency       TEXT NOT NULL,
  method         TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('confirmed','declined')),
  reference      TEXT NOT NULL,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Score configuration (edited by the Business Owner; see T-B3 / T-A3)
CREATE TABLE IF NOT EXISTS score_criteria (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  key    TEXT NOT NULL UNIQUE,
  label  TEXT NOT NULL,
  weight REAL NOT NULL CHECK (weight >= 0),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS pathways (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  country           TEXT NOT NULL,
  name              TEXT NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  requirements_json TEXT NOT NULL,
  active            INTEGER NOT NULL DEFAULT 1
);

-- One assessment (reviewer score) per application; written by the reviewer API (T-E3)
CREATE TABLE IF NOT EXISTS assessments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  reviewer_id    INTEGER NOT NULL REFERENCES users(id),
  score          REAL NOT NULL CHECK (score >= 0 AND score <= 100),
  comments       TEXT NOT NULL DEFAULT '',
  recommendation TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One report per application. Customers can only read it once released_at is set (release gate).
CREATE TABLE IF NOT EXISTS reports (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  content_json   TEXT NOT NULL,
  generated_by   INTEGER NOT NULL REFERENCES users(id),
  generated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  approved_by    INTEGER REFERENCES users(id),
  released_at    TEXT
);

-- Optional AI draft for the reviewer (design.md section 9). Never shown to customers; never sets a score or releases a report.
CREATE TABLE IF NOT EXISTS ai_drafts (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
  draft_json     TEXT NOT NULL,
  generated_by   INTEGER NOT NULL REFERENCES users(id),
  generated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
