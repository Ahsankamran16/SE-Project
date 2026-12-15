# Software Requirements Specification (SRS)

**Project:** Relocation Pathway Assessment Platform | **Version:** 1.0 | **Status:** Complete for the built scope

**Where to find what:** **BRD** = section 2. **FRD** = section 3 (every requirement ends with its **acceptance criteria** in Given / When / Then form). Non-functional requirements = section 4, user stories = section 5, traceability from requirement to test = section 6.

**Sources:** [intent.md](../intent.md), [specs.md](../specs.md), [design.md](../design.md). The BRD objectives BR1 to BR4 and the stakeholder list come from Ahsan Kamran's SRS (`SRS.md` on the `ahsan-part` branch (folder `ahsan-work/`)).

---

# 1. Introduction

**Purpose.** This document states what the system must do so that the team, the Product Owner and the assessors agree on one scope.

**Product.** A web application where customers pay for an assessment of relocation pathways. They submit profile information and supporting evidence. The system validates the data, calculates scores and prepares pathway options with the **3 best places to relocate**. An authorised assessor (reviewer) reviews the result **before the report is released**.

**Scope.** Selected pathways only. Filing a visa or immigration application is out of scope.

**Definitions.** *Application*: one customer submission (a customer may have several). *Pathway*: a migration route to a country, for example a skilled worker visa. *Criterion*: a scored factor (age, education, experience, language, funds, occupation). *Release gate*: the rule that a customer sees a report only after a reviewer releases it.

# 2. Business Requirements Document (BRD)

## 2.1 Business objectives
| ID | Requirement |
|----|-------------|
| BR1 | Sell a paid relocation assessment that recommends 3 places |
| BR2 | An authorised assessor reviews every result before release |
| BR3 | The Business Owner controls scoring and sees workload and revenue |
| BR4 | Cover selected pathways only; no application filing |

## 2.2 Stakeholders and roles
| Role | Interest |
|------|----------|
| Customer | Pays for an assessment, submits profile and documents, reads the released report |
| Reviewer (assessment person) | Validates the data, scores the application, approves or rejects, releases the report |
| Business Owner | Configures scoring, creates staff accounts, monitors workload and revenue |

## 2.3 Scope
**In scope:** login and signup, three fixed roles, role dashboards, customer application and document pages, simulated payment, information validation, score calculation and top-3 ranking, reviewer assessment and release, Business Owner score configuration, optional AI draft for the reviewer.
**Out of scope:** filing a visa application, real payment processing, legal or immigration advice, job placement.

## 2.4 Success criteria
- The full flow works end to end for all three roles.
- No report is visible to a customer until a reviewer releases it.
- Deliverables are complete: this SRS, intent.md, specs.md, design.md, tasks.md, test-results.md and release-checklist.md.

## 2.5 Assumptions and constraints
- Payment is simulated; the assessment fee defaults to 99.00 USD and is set by the server configuration.
- Destination data and scoring requirements are illustrative, not official immigration criteria.
- The AI draft is optional. Without an API key a local template draft is used and no data leaves the server.
- Stack: React frontend, Node.js and Express backend, SQL database (SQLite for development).
- Team of five working in a 6-hour build plan (tasks.md).

# 3. Functional Requirements Document (FRD)

Each requirement has an ID, a priority (Must, Should or Could) and acceptance criteria written as Given / When / Then. The acceptance criteria are therefore part of each requirement below.

## 3.1 Auth (FR-AUTH)

**FR-AUTH-1 Signup (Must).** A visitor can create an account with name, email, password (8+ characters). Public signup creates customers only; choosing another role is possible only when the server option `ALLOW_ROLE_SIGNUP` is on, and it must be off by default (defect DEF-04). Passwords are stored hashed (bcrypt).
- Given a valid unused email and a password of 8+ characters, When the visitor posts to `POST /auth/signup`, Then the system returns 201 with `{token, user}` and the role is `customer`.
- Given an email that already exists (in any letter case), When the visitor signs up, Then the account is not created and the system returns 409 `EMAIL_TAKEN`.
- Given `ALLOW_ROLE_SIGNUP` is off and the request asks for reviewer or business_owner, Then no privileged account is created.
- Given a password shorter than 8 characters or a missing field, When the visitor signs up, Then the system returns 400 with validation details.

**FR-AUTH-2 Login (Must).** A registered user can log in with email and password.
- Given correct credentials, When the user posts to `POST /auth/login`, Then the system returns 200 with `{token, user}`.
- Given wrong credentials, When the user logs in, Then the system returns 401 and no token.

**FR-AUTH-3 Current user (Must).** A logged-in user can fetch their own profile.
- Given a valid token, When the user calls `GET /auth/me`, Then the system returns `{user}` without the password hash.

**FR-AUTH-4 Token-protected API (Must).** All endpoints except signup and login require `Authorization: Bearer <token>`.
- Given a missing, invalid or expired token, When any protected endpoint is called, Then the system returns 401.

## 3.2 Roles and access control (FR-ROLE)

**FR-ROLE-1 Fixed roles (Must).** The system supports exactly three roles: customer, business_owner, reviewer.
- Given a user with a role, When they log in, Then the UI and API expose only the features of that role.

**FR-ROLE-2 Role guards (Must).** An endpoint restricted to one role rejects all other roles.
- Given a customer, When they call a reviewer-only endpoint (for example `POST /applications/:id/claim`), Then the system returns 403.

**FR-ROLE-3 Customer data isolation (Must).** A customer can only see their own applications, documents, payments and reports.
- Given application A owned by customer 1, When customer 2 requests it, Then the system returns 404.

**FR-ROLE-4 Staff visibility (Must).** Reviewers and the business owner never see applications in `draft` or `paid` status.
- Given an application in `draft` or `paid`, When a reviewer or the owner lists applications, Then it is not included.

## 3.3 Customer: applications, documents, payment (FR-CUST)

**FR-CUST-1 Create application (Must).** A customer can create several applications, each with a title and an optional profile.
- Given a logged-in customer, When they call `POST /applications` with a title, Then the system returns 201 with an application in status `draft`.

**FR-CUST-2 Profile data (Must).** The profile holds: full_name, age, nationality, current_country, education_level (high_school, diploma, bachelor, master, phd), years_experience, occupation, language_level (none, basic, intermediate, advanced, native), savings_usd.
- Given an invalid enum value or negative number, When the profile is saved, Then the system returns 400 with the field in `details`.

**FR-CUST-3 Edit application (Must).** A customer can edit the title and profile (merged) only while the status is `draft` or `paid`.
- Given status `draft` or `paid`, When the customer calls `PATCH /applications/:id`, Then the changes are merged and returned.
- Given status `submitted` or later, When the customer edits, Then the system returns 409.

**FR-CUST-4 Simulated payment (Must).** A customer can pay with card, bank_transfer or wallet. Payment is simulated.
- Given a draft application, When the customer posts a valid payment, Then a payment is saved as `confirmed`, the application becomes `paid` and the system returns 201.
- Given method `card` and `card_last4` = `0002`, When the customer pays, Then the payment is recorded as `declined`, the system returns 402 and the status does not change.

**FR-CUST-5 Upload documents (Must).** A customer can upload PDF, PNG or JPG files up to 5 MB with a doc_type (passport, education_certificate, employment_letter, bank_statement, language_certificate, other), only in `draft` or `paid`.
- Given a valid file, When the customer uploads it, Then the system returns 201 with the document record.
- Given a file over 5 MB, Then the system returns 413. Given another file type, Then the system returns 400.

**FR-CUST-6 Delete document (Should).** A customer can delete their own document only in `draft` or `paid`.
- Given status `draft` or `paid`, When the customer deletes a document, Then the system returns 204. Given a later status, Then the system returns 409.

**FR-CUST-7 Submit application (Must).** A customer can submit only when payment is confirmed, the profile is complete, and at least one document is attached.
- Given all three conditions, When the customer calls `POST /applications/:id/submit`, Then the status becomes `submitted`.
- Given an unpaid application, Then the system returns 402. Given an incomplete profile or no document, Then the system returns 422.

**FR-CUST-8 List and view own applications (Must).** A customer can list their applications (optional status filter) and open the detail page (documents, payment, assessment status, report_released flag).
- Given a rejected application, When the customer opens it, Then the rejection reason is shown.

**FR-CUST-9 Download documents (Should).** Only the owning customer and staff can download a document.
- Given another customer, When they call `GET /documents/:docId/download`, Then the system returns 404.

## 3.4 Reviewer: view data, assessment, score, release (FR-REV)

**FR-REV-1 Reviewer queue (Must).** A reviewer can list applications by scope: `waiting` (default), `mine`, `done`, with counts for each scope.
- Given submitted applications exist, When the reviewer calls `GET /reviewer/queue`, Then waiting applications are returned with title, status, customer name, document count, score and has_report.

**FR-REV-2 Claim application (Must).** A reviewer can claim a `submitted` application, which becomes `in_review` and assigned to them.
- Given a submitted application, When a reviewer claims it, Then the status becomes `in_review`. A repeat claim by the same reviewer returns 200.
- Given an application claimed by another reviewer, Then the system returns 409 `ASSIGNED_TO_OTHER`.

**FR-REV-3 Review view (Must).** A reviewer sees the customer's profile, documents, payment, assessment, report, validation checks and the actions allowed.
- Given an application, When the reviewer calls `GET /applications/:id/review`, Then `checks` and `actions` (can_claim, can_assess, can_generate_report, can_release, can_reject) are included.

**FR-REV-4 Assessment score (Must).** A reviewer can save a score from 0 to 100, with optional comments and a recommendation (max 2000 characters each).
- Given a score of 0-100, When the reviewer calls `PUT /applications/:id/assessment`, Then the assessment is saved and a waiting application is claimed automatically.
- Given a score outside 0-100 or non-numeric, Then the system returns 400. Given a released or rejected application, Then the system returns 409.

**FR-REV-5 Reject application (Must).** A reviewer can reject a `submitted` or `in_review` application with a reason of 10 to 2000 characters.
- Given a valid reason, When the reviewer calls `POST /applications/:id/reject`, Then the status becomes `rejected` and the reason is stored and shown to the customer.
- Given a reason shorter than 10 characters, Then the system returns 400.

**FR-REV-6 Release report (Must).** Only the assigned reviewer can release a report, and only when a generated report and an assessment score exist.
- Given the preconditions, When the reviewer calls `POST /applications/:id/report/release`, Then `released_at` and `approved_by` are set and the status becomes `released`.
- Given a missing report or score, Then the release is refused. Given another reviewer, Then the system returns 409 `ASSIGNED_TO_OTHER`.

## 3.5 Business Owner: score configuration (FR-OWN)

**FR-OWN-1 View and edit criteria (Must).** The owner can view all criteria with `GET /score-config` and change the weight (0 to 1000), label and active flag of the existing criteria with `PUT /score-config/criteria`. New criteria keys cannot be added because each key needs a fit rule in the scoring engine.
- Given valid values, When the owner saves, Then the changes persist in `score_criteria`, all together or not at all, and the updated list is returned.
- Given a negative, non-numeric or too large weight, an unknown key, a repeated key or an unknown field, Then the system returns 400 with the failing fields and nothing is saved.

**FR-OWN-2 Manage pathways (Must).** The owner can add pathways with `POST /score-config/pathways` and change them with `PATCH /score-config/pathways/:id` (country, name, description, requirements, active). Pathways are deactivated, not deleted.
- Given valid data, When the owner saves, Then `pathways` is updated, keywords are stored in lower case, and inactive pathways are excluded from future reports.
- Given invalid requirements (age range, education or language level, numbers out of range, empty keyword list, unknown requirement), Then the system returns 400 with the failing fields.
- Given a pathway with the same country and name already exists, Then the system returns 409 `PATHWAY_EXISTS`. Given an unknown id, Then the system returns 404.

**FR-OWN-3 Weight validity (Should).** At least one criterion must stay active and the total active weight must be greater than 0.
- Given all criteria deactivated, When the owner saves, Then the system rejects the change with a clear message.

**FR-OWN-4 Effect on reports (Should).** Configuration changes apply only to reports generated after the change; released reports are not changed.
- Given a released report, When the owner changes weights, Then the released report content is unchanged.

**FR-OWN-5 Owner-only access (Must).** Only the business_owner role can read or write the configuration.
- Given a customer or reviewer, When they call the score-config API, Then the system returns 403.

## 3.6 Scoring and top-3 recommendation (FR-SCORE)

**FR-SCORE-1 Pathway score (Must).** For each active pathway, the system calculates a score from 0 to 100 by comparing the customer's profile with the pathway requirements, weighted by the active criteria.
- Given a profile and the configured weights, When a report is generated, Then every active pathway gets a score in the range 0-100.

**FR-SCORE-2 Top 3 (Must).** The report lists the 3 highest-scoring pathways (country, name, score, per-criterion breakdown), ordered from highest to lowest.
- Given at least 3 active pathways, When a report is generated, Then exactly 3 places are returned in descending order of score.
- Given fewer than 3 active pathways, Then all available places are returned with a note in the report.

**FR-SCORE-3 Deterministic (Must).** The same profile and the same configuration always produce the same ranking; ties are broken in a fixed, documented order.
- Given two runs with identical inputs, Then the outputs are identical.

**FR-SCORE-4 Active items only (Must).** Inactive criteria and inactive pathways never affect the score or appear in results.
- Given a pathway or criterion set to inactive, When a new report is generated, Then that pathway is not listed and that criterion does not change any score.

**FR-SCORE-5 Interface stability (Should).** The engine keeps the `rankDestinations()` inputs and outputs so the report endpoint works with the default or the replaced engine. If weights are not configured, fixed default weights are used.
- Given a stored score configuration, When the report is generated, Then it returns exactly 3 places with `pathway_id, country, pathway, description, score, breakdown, gaps`, whichever engine produced them.

## 3.7 Dashboards (FR-DASH)

**FR-DASH-1 Role-based dashboard (Must).** `GET /dashboard` returns `{role, dashboard}` with a shape that depends on the caller's role.
- Given a logged-in customer, reviewer or owner, When they request the dashboard, Then they get `role` and only the figures for their own role. Without a token the answer is 401.

**FR-DASH-2 Owner dashboard (Must).** Shows the number of assessments **done** (released + rejected) and **in process** (submitted + in_review).
- Given applications in various statuses, When the owner opens the dashboard, Then the counts match those definitions. Draft and paid applications are not counted.

**FR-DASH-3 Reviewer dashboard (Should).** Shows counts of waiting, mine and done applications, matching `GET /reviewer/queue`.
- Given applications waiting, claimed by this reviewer, and finished, When the reviewer opens the queue, Then the three counts equal the number of rows in each tab.

**FR-DASH-4 Customer dashboard (Should).** Shows the customer's own applications grouped by status with a link to released reports.
- Given a customer with several applications, When they open their dashboard, Then they see only their own applications, and a report link appears only for a released one.

## 3.8 Validation and report (FR-RPT)

**FR-RPT-1 Profile validation (Must).** Before submission and before report generation, the profile is checked for completeness and valid values (required fields present, enums valid, numbers within sensible ranges). Issues are returned as `profile_issues`.
- Given a missing field, When validation runs, Then `profile_complete` is false and the issue is listed.

**FR-RPT-2 Report generation (Must).** A reviewer can generate a report for an application with a draft report containing the top 3 places, the scores and the assessment comments.
- Given a claimed application, When the reviewer calls `POST /applications/:id/report/generate`, Then the system returns 201 with a report that is hidden from the customer.

**FR-RPT-3 Release gate (Must).** A customer cannot see a report until it is released.
- Given an unreleased report, When the customer calls `GET /applications/:id/report`, Then the system returns 403.
- Given a rejected application, Then the system returns 409 `APPLICATION_REJECTED`.
- Given a released report, Then the customer receives `{report, assessment}`.

**FR-RPT-4 Release audit (Should).** Each released report records who approved it and when (`approved_by`, `released_at`).
- Given a reviewer releases a report, When the report is read afterwards, Then it shows who approved it and the release time, and the reviewer cannot change the score again.

## 3.9 Optional: AI draft assessment (FR-AI)

**FR-AI-1 Draft on request (Could).** A reviewer can ask an AI agent to draft an assessment report for an application.
- Given a claimed application, When the reviewer requests a draft, Then the draft is saved clearly labelled as AI-generated.

**FR-AI-2 Human approval (Could).** An AI draft is never visible to the customer and can only be released after the reviewer reviews it and the normal release gate (FR-RPT-3) is passed.
- Given an AI draft exists, When the customer requests the draft or the report before release, Then the draft is never returned (403 or absent), and the draft alone never changes the status or releases the report.

# 4. Non-functional requirements (NFR)

- **NFR-SEC-1** Passwords are hashed with bcrypt; authentication uses JWT.
- **NFR-SEC-2** Every endpoint enforces role and ownership checks on the server, not only in the UI.
- **NFR-SEC-3** Uploads are limited to PDF/PNG/JPG, 5 MB, with stored file names not taken from user input.
- **NFR-SEC-4** All input is validated; errors use the format `{"error":{"code","message","details?"}}` with the status codes in design.md section 5.
- **NFR-SEC-5** Responses never include password hashes.
- **NFR-USE-1** Each role completes its main flow within a few clicks; form errors point to the field to fix.
- **NFR-PERF-1** Normal pages and API calls respond in under 2 seconds on a development machine; report generation in under 5 seconds.
- **NFR-REL-1** Status changes follow the workflow in design.md section 4; invalid transitions return 409.
- **NFR-AUD-1** Release actions are traceable (approved_by, released_at).
- **NFR-PRIV-1** Customer documents are visible only to the owning customer and staff.

# 5. User stories

| ID | Story | FR |
|----|-------|----|
| US-01 | As a visitor, I want to sign up with email and password so that I can use the service. | FR-AUTH-1 |
| US-02 | As a user, I want to log in so that I see the pages for my role. | FR-AUTH-2, FR-ROLE-1 |
| US-03 | As a customer, I want to create an application and fill in my profile so that I can be assessed. | FR-CUST-1, FR-CUST-2, FR-CUST-3 |
| US-04 | As a customer, I want to pay for the assessment so that my application can be submitted. | FR-CUST-4 |
| US-05 | As a customer, I want to upload my documents so that the reviewer can verify my profile. | FR-CUST-5, FR-CUST-6 |
| US-06 | As a customer, I want to submit my application once it is complete so that a reviewer can start. | FR-CUST-7 |
| US-07 | As a customer, I want to see all my applications and their status so that I know where each one stands. | FR-CUST-8, FR-DASH-4 |
| US-08 | As a customer, I want to read my released report with the 3 best places so that I can decide where to relocate. | FR-RPT-3, FR-SCORE-2 |
| US-09 | As a customer, I want to see the reason if my application is rejected so that I can fix it. | FR-REV-5, FR-CUST-8 |
| US-10 | As a reviewer, I want a queue of waiting applications so that I can pick the next one. | FR-REV-1, FR-REV-2 |
| US-11 | As a reviewer, I want to see the customer's data, documents and validation checks in one view so that I can assess quickly. | FR-REV-3, FR-RPT-1 |
| US-12 | As a reviewer, I want to enter a score and comments so that my assessment is recorded. | FR-REV-4 |
| US-13 | As a reviewer, I want to generate a report with the top 3 places so that I can check it before release. | FR-RPT-2, FR-SCORE-2 |
| US-14 | As a reviewer, I want to approve and release the report so that the customer can see it. | FR-REV-6, FR-RPT-3 |
| US-15 | As a reviewer, I want to reject an application with a reason so that bad submissions are stopped. | FR-REV-5 |
| US-16 | As a business owner, I want to configure score weights and pathways so that the scoring reflects our business rules. | FR-OWN-1, FR-OWN-2, FR-OWN-3 |
| US-17 | As a business owner, I want a dashboard of assessments done and in process so that I can monitor the business. | FR-DASH-2 |
| US-18 | As a reviewer, I want an AI draft of the assessment so that I save time (optional). | FR-AI-1, FR-AI-2 |

# 6. Traceability matrix (FR -> design -> test case)

The test column names the automated test file (in `backend/tests/`) or the browser test ID (in `frontend/e2e/`). Manual cases are in `test-results.md`.

| FR | Design reference | Endpoint / component | Test case |
|----|------------------|----------------------|-----------|
| FR-AUTH-1 | design.md 5, 8 | POST /auth/signup | auth.test.js, hardening.test.js (DEF-04, DEF-09), TC-E2E-CUST-01 |
| FR-AUTH-2 | design.md 5 | POST /auth/login | auth.test.js, all E2E logins |
| FR-AUTH-3 | design.md 5 | GET /auth/me | auth.test.js |
| FR-AUTH-4 | design.md 5, 8 | auth middleware | auth.test.js, TC-SEC-01, TC-SEC-02 |
| FR-ROLE-1 | design.md 3, 7 | role guards, route guards | TC-E2E-REV-01, TC-E2E-OWN-01 |
| FR-ROLE-2 | design.md 5, 8 | role middleware | auth.test.js, TC-SEC-07, hardening.test.js |
| FR-ROLE-3 | design.md 5 | GET /applications/:id | applications.test.js, report.test.js, TC-SEC-06 |
| FR-ROLE-4 | design.md 4 | GET /applications, queue | applications.test.js |
| FR-CUST-1 | design.md 5 | POST /applications | applications.test.js, TC-E2E-CUST-01 |
| FR-CUST-2 | design.md 3 | profile_json, profileRules.js | applications.test.js, TC-SEC-11 |
| FR-CUST-3 | design.md 4, 5 | PATCH /applications/:id | applications.test.js |
| FR-CUST-4 | design.md 5 | POST /applications/:id/payment | applications.test.js, TC-SEC-05 |
| FR-CUST-5 | design.md 5, 8 | POST /applications/:id/documents | applications.test.js, hardening.test.js (DEF-08), TC-E2E-CUST-01 |
| FR-CUST-6 | design.md 5 | DELETE /documents/:docId | applications.test.js |
| FR-CUST-7 | design.md 4, 5 | POST /applications/:id/submit | applications.test.js, TC-E2E-CUST-01 |
| FR-CUST-8 | design.md 5 | GET /applications, GET /applications/:id | applications.test.js, TC-E2E-CUST-01 |
| FR-CUST-9 | design.md 5 | GET /documents/:docId/download | applications.test.js |
| FR-REV-1 | design.md 5 | GET /reviewer/queue | reviewer.test.js, TC-E2E-REV-01 |
| FR-REV-2 | design.md 4, 5 | POST /applications/:id/claim | reviewer.test.js, TC-E2E-REV-02, TC-E2E-REV-04 |
| FR-REV-3 | design.md 5 | GET /applications/:id/review | reviewer.test.js, TC-E2E-REV-02 |
| FR-REV-4 | design.md 5 | PUT /applications/:id/assessment | reviewer.test.js, TC-E2E-REV-02 |
| FR-REV-5 | design.md 4, 5 | POST /applications/:id/reject | reviewer.test.js, TC-E2E-REV-03 |
| FR-REV-6 | design.md 4, 5 | POST /applications/:id/report/release | report.test.js, reviewer.test.js, TC-E2E-REV-02 |
| FR-OWN-1 | design.md 3, 5 | GET /score-config, PUT /score-config/criteria | TC-OWN-02, TC-OWN-03, TC-OWN-04 |
| FR-OWN-2 | design.md 3, 5 | POST and PATCH /score-config/pathways | TC-OWN-05, TC-OWN-06, TC-OWN-07 |
| FR-OWN-3 | design.md 6 | services/scoreConfigRules.js | TC-OWN-04 |
| FR-OWN-4 | design.md 6 | scoring service, report builder | TC-OWN-08, TC-OWN-09 |
| FR-OWN-5 | design.md 5, 8 | role guard (business_owner) | TC-OWN-01 |
| FR-SCORE-1 | design.md 6 | backend/src/services/scoring.js | report.test.js |
| FR-SCORE-2 | design.md 6 | rankDestinations() | report.test.js (DEF-03) |
| FR-SCORE-3 | design.md 6 | rankDestinations() | report.test.js |
| FR-SCORE-4 | design.md 3, 6 | score_criteria.active, pathways.active | score-config.test.js, TC-E2E-OWN-03 |
| FR-SCORE-5 | design.md 6 | scoring.js | report.test.js (DEF-03) |
| FR-DASH-1 | design.md 5 | GET /dashboard | dashboard.test.js, TC-E2E-OWN-01 |
| FR-DASH-2 | design.md 4, 5 | GET /dashboard (owner) | dashboard.test.js, TC-E2E-OWN-01 |
| FR-DASH-3 | design.md 5 | GET /dashboard, GET /reviewer/queue | dashboard.test.js, reviewer.test.js |
| FR-DASH-4 | design.md 5 | GET /dashboard (customer) | dashboard.test.js |
| FR-RPT-1 | design.md 5 | profileRules.js, review checks | reviewer.test.js, applications.test.js |
| FR-RPT-2 | design.md 5 | POST /applications/:id/report/generate | report.test.js |
| FR-RPT-3 | design.md 5 | GET /applications/:id/report | report.test.js, TC-E2E-CUST-01 (release gate) |
| FR-RPT-4 | design.md 3 | reports.approved_by, released_at | report.test.js |
| FR-AI-1 | design.md 9 | AI draft agent (optional) | ai-draft.test.js, TC-E2E-AI-01 |
| FR-AI-2 | design.md 9 | release gate | ai-draft.test.js (customer never sees the draft, no score, no release) |
