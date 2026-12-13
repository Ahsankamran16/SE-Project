# Design

**Owner:** Alhassan Mustafa with Huthaifah | **Status:** Skeleton, to be filled at T-B1/T-C2 (0:30-1:15)

## 1. Stack decision (confirmed by the team)
| Layer | Choice |
|-------|--------|
| Frontend | React (Vite) |
| Backend | Node.js 20+ with Express 5 (implemented in `backend/`) |
| Database | SQL: SQLite for development (better-sqlite3). The schema is plain SQL in `backend/src/config/schema.sql` |
| Auth | JWT + bcrypt |
| Payment | Simulated |

## 2. Architecture overview
## 3. Data model
Source of truth: `backend/src/config/schema.sql`.

| Table | Purpose |
|-------|---------|
| users | name, email (unique), password_hash, role: customer / business_owner / reviewer |
| applications | customer_id, title, profile_json, status, reviewer_id, submitted_at (one customer, many applications) |
| documents | application_id, doc_type, original/stored name, mime type, size |
| payments | application_id, amount_cents, method, status (confirmed/declined), reference |
| score_criteria | key, label, weight, active (edited by Business Owner) |
| pathways | country, name, requirements_json, active |
| assessments | one per application: reviewer_id, score 0-100, comments, recommendation |
| reports | one per application: content_json, approved_by, **released_at** (release gate) |

Customer profile fields: full_name, age, nationality, current_country, education_level (high_school, diploma, bachelor, master, phd), years_experience, occupation, language_level (none, basic, intermediate, advanced, native), savings_usd.
## 4. Application status workflow
`draft` -> (payment) `paid` -> (submit: needs complete profile + 1 document) `submitted` -> (reviewer generates report) `in_review` -> (reviewer releases) `released`, or `rejected` (reviewer API, T-E3).
- Editing and document changes are allowed only in draft/paid.
- Reviewers and the owner never see draft or paid applications.
- Dashboard meaning: **done** = released + rejected; **in process** = submitted + in_review.
## 5. API contract
Base URL `/api`. JSON in and out. Auth: `Authorization: Bearer <token>`. Errors: `{"error":{"code","message","details?"}}`.
Status codes: 400 validation, 401 not logged in, 402 payment, 403 wrong role / report not released, 404 not found or not yours, 409 wrong state, 413 file too large, 422 incomplete application.

| Method + path | Role | Request | Response |
|---|---|---|---|
| POST /auth/signup | public | name, email, password (8+), role? (customer default) | 201 {token, user} |
| POST /auth/login | public | email, password | 200 {token, user} |
| GET /auth/me | any | | {user} |
| POST /applications | customer | title, profile? | 201 {application} |
| GET /applications?status= | any | | {applications} (customer: own; staff: submitted and later) |
| GET /applications/:id | any | | {application, documents, payment, assessment?, report_released} |
| PATCH /applications/:id | customer | title?, profile? (merged) | {application} (draft/paid only) |
| POST /applications/:id/payment | customer | method: card / bank_transfer / wallet, card_last4 (card) | 201 {payment, application}; card_last4 "0002" is declined (402) |
| POST /applications/:id/documents | customer | multipart: file (PDF/PNG/JPG, 5 MB), doc_type | 201 {document} |
| GET /applications/:id/documents | any | | {documents} |
| GET /documents/:docId/download | owner of app / staff | | file |
| DELETE /documents/:docId | customer | | 204 (draft/paid only) |
| POST /applications/:id/submit | customer | | {application} (needs payment, full profile, 1+ document) |
| POST /applications/:id/report/generate | reviewer | | 201 {report} with top 3 places (draft, hidden from customer) |
| GET /applications/:id/report | any | | {report, assessment}. Customer gets 403 until released |
| POST /applications/:id/report/release | reviewer | | {report, application}. Needs a generated report and an assessment score |
| GET /dashboard | any | | {role, dashboard} (shape depends on role) |

Document types: passport, education_certificate, employment_letter, bank_statement, language_certificate, other.

**Still to build (other owners), using the tables above:**
- Reviewer API (T-E3, Abdur): write `assessments`, reject an application, claim/queue endpoints.
- Score config API (T-B3, Alhassan): read/write `score_criteria` and `pathways` for the Business Owner page.
## 6. Scoring and top-3 algorithm
## 7. UI pages and navigation per role
## 8. Security: password hashing, role guards, upload limits
## 9. AI agent (optional) design
