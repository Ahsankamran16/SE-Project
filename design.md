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
`draft` -> (payment) `paid` -> (submit: needs complete profile + 1 document) `submitted` -> (reviewer claims, scores or generates the report) `in_review` -> (reviewer releases) `released`, or (reviewer rejects with a reason, from submitted or in_review) `rejected`.
- A reviewer works only on applications that are waiting (`submitted`) or that they claimed. Claimed by someone else: 409 `ASSIGNED_TO_OTHER`.
- `applications.rejection_reason` holds the reviewer's reason; the customer sees it on the application.
- Editing and document changes are allowed only in draft/paid.
- Reviewers and the owner never see draft or paid applications.
- Dashboard meaning: **done** = released + rejected; **in process** = submitted + in_review.
## 5. API contract
Base URL `/api`. JSON in and out. Auth: `Authorization: Bearer <token>`. Errors: `{"error":{"code","message","details?"}}`.
Status codes: 400 validation, 401 not logged in, 402 payment, 403 wrong role / report not released, 404 not found or not yours, 409 wrong state, 413 file or body too large, 422 incomplete application, 429 too many login attempts.

| Method + path | Role | Request | Response |
|---|---|---|---|
| POST /auth/signup | public | name, email, password (8 to 72 bytes), role? | 201 {token, user}. Creates customers only (role signup is off by default, see README) |
| POST /auth/login | public | email, password | 200 {token, user}. 429 + Retry-After after 5 failed attempts per account+IP (or 30 per IP) in 15 minutes |
| POST /users | business_owner | name, email, password, role: reviewer or business_owner | 201 {user}. Only way to create staff accounts |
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
| GET /applications/:id/report | any | | {report, assessment}. Customer gets 403 until released, 409 APPLICATION_REJECTED if rejected |
| POST /applications/:id/report/release | reviewer | | {report, application}. Needs a generated report and an assessment score; only the assigned reviewer (409 ASSIGNED_TO_OTHER) |
| GET /dashboard | any | | {role, dashboard} (shape depends on role) |
| GET /reviewer/queue?scope= | reviewer | scope: waiting (default) / mine / done | {scope, counts {waiting, mine, done}, applications} (id, title, status, customer_name, document_count, assessment_score, has_report) |
| POST /applications/:id/claim | reviewer | | {application} (submitted -> in_review, assigned to caller; repeat is 200) |
| GET /applications/:id/review | reviewer, owner | | {application, documents, payment, assessment, report, checks {profile_complete, profile_issues, document_count, document_types, payment_confirmed}, actions {can_claim, can_assess, can_generate_report, can_release, can_reject}} |
| GET /applications/:id/assessment | reviewer, owner | | {assessment} or {assessment: null} |
| PUT /applications/:id/assessment | reviewer | score (number 0-100), comments?, recommendation? (max 2000 chars) | {assessment, application}. Claims a waiting application; 409 after release or rejection |
| POST /applications/:id/reject | reviewer | reason (10-2000 chars) | {application} with status rejected and rejection_reason |

Document types: passport, education_certificate, employment_letter, bank_statement, language_certificate, other.

**Still to build (other owners), using the tables above:**
- Score config API (T-B3, Alhassan): read/write `score_criteria` and `pathways` for the Business Owner page.
## 6. Scoring and top-3 algorithm
## 7. UI pages and navigation per role
### Visual theme: "Trust & Authority Navy"
Chosen to project stability and official credibility for a relocation / immigration service. Defined once in `frontend/src/theme.css`; `styles.css` reads the tokens.

| Role | Name | Hex | Used for |
|------|------|-----|----------|
| Primary | Deep Navy | #1B365D | Headers, navigation bar, primary buttons, links |
| Secondary | Slate Blue | #4A777A | Subheadings (h2), secondary buttons (`.btn-secondary`), step indicators |
| Accent (CTA) | Warm Amber | #D97706 | Call-to-action buttons (`.btn-cta`), focus outline, nav bar underline |
| Background | Soft Off-White | #F8FAFC | Main page background |
| Text | Charcoal | #1E293B | Body copy and form labels |

Accessibility: white on navy 12.1:1, charcoal on off-white 14.0:1, slate on white 5.0:1, charcoal on amber 4.6:1. White text on amber is only 3.2:1, so `.btn-cta` uses charcoal text. Success, warning and error colours are unchanged.

## 8. Security: password hashing, role guards, upload limits
## 9. AI agent (optional) design
