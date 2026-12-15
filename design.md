# Design

**Owner:** Alhassan Mustafa with Huthaifah | **Status:** Draft v1. Sections 2, 6, 8 and 9 filled; section 7 (UI pages) pending the frontend file list.

## 1. Stack decision (confirmed by the team)
| Layer | Choice |
|-------|--------|
| Frontend | React (Vite) |
| Backend | Node.js 20+ with Express 5 (implemented in `backend/`) |
| Database | SQL: SQLite for development (better-sqlite3). The schema is plain SQL in `backend/src/config/schema.sql` |
| Auth | JWT + bcrypt |
| Payment | Simulated |

## 2. Architecture overview
A single-page React app talks to a REST API over JSON. The API is a layered Express app on top of one SQLite database. Uploaded files are stored on the server's disk; only metadata is in the database.

```
React (Vite) frontend
        |  HTTPS, JSON, Authorization: Bearer <JWT>
        v
Express 5 API  (backend/src)
  routes/index.js        maps /api paths to controllers
  middleware/auth.js     verifies JWT, checks role
  middleware/errors.js   one error format {"error":{code,message,details?}}
  controllers/           request handling per area:
                         auth, application, document, reviewer, report, dashboard
  services/              business rules:
                         access.js (who may see what), profileRules.js (validation),
                         scoring.js (top-3 ranking), reportBuilder.js (report content)
  models/                SQL access per table (applications, assessments, documents,
                         payments, reports, scoring config, users, dashboard)
  config/                db.js, env.js, schema.sql, seed.js
        |
        v
SQLite (better-sqlite3)  +  uploads folder (document files)
```

Request flow: route -> auth middleware (401/403) -> controller -> service rules (422/409) -> model (SQL) -> JSON response, with errors handled in one place.

Main design rules:
- The server is the source of truth for permissions and status changes; the UI only hides what the API refuses.
- Business rules live in `services/`, so they can be changed (for example the scoring engine) without touching routes.
- The release gate is enforced in the API: a customer cannot read a report until `reports.released_at` is set.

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
| ai_drafts | one per application: optional AI draft (label, content, source), never shown to customers |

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
| POST /applications/:id/ai-draft | reviewer | | 201 {draft {label, summary, strengths, gaps, recommendation, source, fallback_reason?}}. Same workable-application rules as assessment; draft is stored and labelled "DRAFT: AI-generated, needs human review" |
| GET /applications/:id/ai-draft | reviewer, owner | | {draft} or {draft: null}. Customers get 403 |
| GET /score-config | business_owner | | {criteria [{id, key, label, weight, active}], pathways [{id, country, name, description, requirements, active}]} (includes inactive rows) |
| PUT /score-config/criteria | business_owner | criteria: [{key, weight? (0-1000), label? (1-60 chars), active?}] (existing keys only, partial) | {criteria}. 400 if a key is unknown, a value is invalid, or no criterion stays active with weight above 0; all changes are saved together or not at all |
| POST /score-config/pathways | business_owner | country, name, description?, requirements {ideal_age [min,max], education, experience_years, language, funds_usd, in_demand [keywords]}, active? (default true) | 201 {pathway}; 409 PATHWAY_EXISTS for the same country and name; keywords are stored lower case |
| PATCH /score-config/pathways/:id | business_owner | any of country, name, description, requirements (full object), active | {pathway}; 404 unknown id; 400 empty or invalid body; 409 PATHWAY_EXISTS |

Document types: passport, education_certificate, employment_letter, bank_statement, language_certificate, other.

**Score configuration (T-B3, built):** the four `/score-config` endpoints above read and write `score_criteria` and `pathways` for the Business Owner page. Criteria keys are fixed (age, education, experience, language, funds, occupation) because each has a fit rule in `scoring.js`; the owner changes their weight, label and active flag. Pathways are never deleted, only deactivated. Changes apply to reports generated afterwards; released reports keep their stored content.
## 6. Scoring and top-3 algorithm
Implemented in `backend/src/services/scoring.js` (`rankDestinations`, `scorePathway`).

**Inputs**
- `profile`: the validated customer profile (see section 3).
- `pathways`: active pathways, each with `id, country, name, description, requirements`.
- `criteria`: active score criteria `{key, label, weight}` (configured by the Business Owner).

**Pathway requirements (`requirements_json`)**

| Field | Meaning |
|-------|---------|
| `ideal_age` | `[min, max]` best age range |
| `education` | minimum education level |
| `experience_years` | years of experience needed |
| `language` | minimum language level |
| `funds_usd` | savings needed |
| `in_demand` | list of occupation keywords in demand |

**Step 1: fit per criterion (each returns 0 to 100, then rounded to a whole number)**

| Criterion key | Rule |
|---|---|
| `age` | 100 if age is inside `ideal_age`; otherwise 100 minus 10 points for each year outside the range (never below 0) |
| `education` | (customer level index / required level index) x 100, capped at 100. Levels in order: high_school, diploma, bachelor, master, phd. A required index of 0 gives 100 |
| `experience` | (years_experience / experience_years) x 100, capped at 100. A requirement of 0 or less gives 100 |
| `language` | (customer level index / required level index) x 100, capped at 100. Levels in order: none, basic, intermediate, advanced, native |
| `funds` | (savings_usd / funds_usd) x 100, capped at 100. A requirement of 0 or less gives 100 |
| `occupation` | 100 if the lowercase occupation contains any `in_demand` keyword; otherwise 40 |

A criterion key with no matching fit rule scores 0.

**Step 2: weighted score per pathway**

```
score = sum(weight x fit) / sum(weight)        (rounded to 1 decimal)
score = 0 when the total weight is 0
```

Only active criteria are passed in, so deactivating a criterion removes it from both the sum and the total weight. Weights do not need to add up to 100 because the result is divided by the total weight.

**Step 3: gaps and breakdown**
- `breakdown`: for each criterion `{key, label, weight, fit}`.
- `gaps`: labels of criteria with a fit below **60** (GAP_THRESHOLD). The report uses these to explain weak points.

**Step 4: ranking and top 3**
1. Sort all pathways by score, highest first.
2. Keep only the best pathway for each country, so the results are different places, not the same country twice.
3. The report builder takes the first 3 entries as the **top 3 places** for relocation (`top_places`) and the next 5 as `other_options`. If fewer than 3 countries remain, it lists what is available.

**Ties:** equal scores keep the order in which pathways were passed in (the sort is stable), so the result is repeatable as long as pathways are always loaded in the same order (by `id`).

**Worked example (weights: age 1, education 2)**
- Country A pathway: age fit 100, education fit 50 -> (1x100 + 2x50) / 3 = 66.7
- Country B pathway: age fit 80, education fit 100 -> (1x80 + 2x100) / 3 = 93.3
- Ranking: B (93.3), then A (66.7).

**Replaceability:** the engine can be replaced if `rankDestinations(profile, pathways, criteria)` keeps the same inputs and returns the same output shape (`pathway_id, country, pathway, description, score, breakdown, gaps`).

**Business Owner configuration:** changes to weights, active flags and pathways affect reports generated afterwards; reports already generated or released are not recalculated.

## 7. UI pages and navigation per role

| Role | Route | Page |
|---|---|---|
| public | /login, /signup | Login, Signup (customers only) |
| customer | /customer | Dashboard: counts and latest status |
| customer | /customer/apply, /customer/applications/:id/edit | Multi-step application form (profile) |
| customer | /customer/applications | My applications with status timeline |
| customer | /customer/applications/:id | Detail: documents upload, payment status, submit |
| customer | /customer/applications/:id/pay | Simulated payment |
| customer | /customer/applications/:id/report | Released report: top 3 places, score breakdown |
| reviewer | /reviewer | Queue: waiting / mine / done |
| reviewer | /reviewer/applications/:id | Review: checks, documents, score, AI draft panel, generate report, release or reject |
| business_owner | /owner | Dashboard: workload, revenue, status counts |
| business_owner | /owner/score-config | Criteria weights and pathway add / edit / activate |
| business_owner | /owner/staff | Create reviewer and owner accounts |

Route guards in `App.jsx` send each role to its own area; the API enforces the same rules (a hidden page is not security).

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
| Area | Design rule |
|------|-------------|
| Passwords | Stored only as bcrypt hashes in `users.password_hash`; never returned by any endpoint; minimum 8 characters at signup |
| Sessions | JWT sent as `Authorization: Bearer <token>`; missing, invalid or expired token gives 401 |
| Role guards | Role checked on the server for every protected route (`middleware/auth.js`); wrong role gives 403 |
| Ownership | A customer reaches only their own applications, documents, payments and reports; another customer's data gives 404 (`services/access.js`) |
| Staff visibility | Reviewers and the owner never see `draft` or `paid` applications |
| Release gate | Customers get 403 on the report until `reports.released_at` is set; a rejected application gives 409 `APPLICATION_REJECTED` |
| Uploads | Only PDF, PNG, JPG; maximum 5 MB (413 if larger); the file is stored under a generated `stored_name`, never the user's file name; downloads only for the owning customer and staff |
| Input validation | Profile checked by `profileRules.js` (for example age 16-80, experience 0-60, savings >= 0, level values from fixed lists); assessment score 0-100; text fields length-limited; failures give 400 with `details` |
| SQL safety | All queries use parameters (prepared statements), not string concatenation |
| Errors | One format `{"error":{"code","message","details?"}}`; messages do not expose stack traces or internal paths |
| Payment | Simulated; the full card number is never stored, only `card_last4`; `0002` is the test decline |
| Audit | Released reports record `approved_by` and `released_at` |

## 9. AI agent (optional) design
*Optional. Built after the required scope was complete (see tasks.md).*

**Purpose:** help the reviewer by drafting the written part of the assessment from data the system already has.

**Status: built.** Endpoints `POST/GET /applications/:id/ai-draft` are in the API contract (section 5); code in `backend/src/services/aiDraft.js`, UI in the "AI draft" panel of `ReviewDetail.jsx`.

**Model call:** only if `ANTHROPIC_API_KEY` is set, the server calls the Messages API with `AI_MODEL` (default `claude-sonnet-5-5`). The key stays on the server. With no key, or on any error, a local template draft is returned (`source: "template"`, `fallback_reason` set when a call failed) and nothing leaves the server. The customer's full name is never sent.

**Flow:**
1. The reviewer opens a claimed application and clicks "Draft with AI".
2. The API sends the agent the validated profile, the top-3 results with their breakdown and gaps, and the document types received. No raw document files and no password or payment data are sent.
3. The agent returns a draft summary, strengths, gaps and a suggested recommendation.
4. The draft is stored in the `ai_drafts` table and labelled "DRAFT: AI-generated, needs human review".
5. The reviewer edits or discards it, sets the score, and only then uses the normal release step.

**Rules**
- The AI never sets the score and never releases a report.
- A customer never sees an AI draft until a reviewer has approved the report (release gate unchanged).
- If the agent is unavailable, the normal manual flow still works.
