# Test Results

**Owner:** Abdur Rehman (QA) | **Status:** In progress. Backend and reviewer pages tested; customer pages, owner pages and score configuration not pushed yet.
**Last full regression:** 2026-12-13, branch `Abdur-Working` (based on `Huthaifah-Working` @ `ca076bf`)

## 1. Test plan (scope, tools, environments)

### 1.1 Scope
| In scope | Out of scope (this release) |
|----------|-----------------------------|
| Auth: signup, login, token, role guards | Real payment gateway (payment is simulated) |
| Customer: applications, profile validation, documents, simulated payment, submit | Visa or application filing |
| Reviewer: queue, claim, review data, assessment score, reject, report generate and release | Email notifications |
| Release gate: customer sees the report only after reviewer release | Load and performance testing |
| Dashboards for all 3 roles | Optional AI draft agent (tested only if T-B5 lands) |
| Score configuration API and page (when T-B3 / T-A3 merge) | |
| Frontend pages for all 3 roles (when merged) | |

### 1.2 Test levels and tools
| Level | What | Tool | Where |
|-------|------|------|-------|
| API integration | Every endpoint, status code, role guard, state change | Node built-in test runner (`node --test`) + `fetch` against an in-memory SQLite server | `backend/tests/*.test.js` |
| Unit | Scoring and top-3 ranking | `node --test` | `backend/tests/report.test.js` |
| Security and robustness | Token tampering, role escalation, injection, uploads, input limits, payment tampering, headers | `node --test`; open defects run as `todo` | `backend/tests/qa-security.test.js` |
| UI end-to-end (automated) | Reviewer pages in a real browser against a real backend with a fresh database | Playwright (`@playwright/test`), installed Microsoft Edge | `frontend/e2e/*.spec.js`, section 2.6 |
| UI (manual) | Page flows per role, form validation, loading and error states | Browser, demo accounts | Section 2, TC-UI-* |
| End-to-end (manual) | Customer pays and submits, reviewer scores and releases, customer reads report | Browser, demo accounts | TC-E2E-01 |

Each API test starts a fresh server on a random port with an in-memory database, seeded with the demo users and default scoring data. Tests do not depend on each other's data or on a local `.env`.

### 1.3 Environments and data
- Node 20 or newer (run on Node 24.21.0, Windows 11).
- Demo accounts (seeded): `customer@demo.com`, `reviewer@demo.com`, `owner@demo.com`; password is `DEMO_PASSWORD` in `backend/src/config/seed.js`.
- Extra accounts are created inside tests (second customer, second reviewer).
- Simulated payment: any 4 digits succeed, `card_last4` `0002` is always declined.

### 1.4 How to run
```
cd backend
npm ci
npm test

cd ../frontend
npm ci
npm run test:e2e      # starts its own backend (port 4100, temp DB) and frontend (5174)
```
E2E uses the installed Edge (`channel: msedge`). Set `E2E_CHANNEL=chrome` to use Chrome instead.

### 1.5 Entry and exit criteria
- **Entry:** module merged to the integration branch and the contract in `design.md` section 5 is up to date.
- **Exit (release):** all API tests pass; every Critical and Major defect closed or accepted by the PO; E2E walkthrough passes for all 3 roles; release gate verified.
- **Severity:** Critical = data leak, wrong role access, or release gate broken. Major = a main flow is wrong or blocked. Minor = wrong message, cosmetic, or workaround exists.

### 1.6 Requirement links
Numbered FR IDs come from `specs.md` (Alhassan, T-B2). Until they are final, cases link to the FR group (FR-ROLE, FR-CUST, FR-REV, FR-DASH, FR-RPT, FR-SCORE). The traceability matrix in `specs.md` section 12 will map each FR ID to these test IDs.

## 2. Test case matrix (ID, FR/AC link, steps, expected)
Result: PASS / FAIL / BLOCKED / NOT RUN. Automated cases: the test name in the source file starts with the ID (reviewer) or is listed in the Steps column.

### 2.1 Auth and roles (`tests/auth.test.js`)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-AUTH-01 | FR-ROLE | Sign up without role | 201, role customer, email lower-cased, no password hash in response | PASS | Abdur | 2026-12-13 |
| TC-AUTH-02 | FR-ROLE | Sign up with an email that exists in other case | 409 EMAIL_TAKEN | PASS | Abdur | 2026-12-13 |
| TC-AUTH-03 | FR-ROLE | Sign up with bad name, email, short password, role `admin` | 400 with all 4 fields in details | PASS | Abdur | 2026-12-13 |
| TC-AUTH-04 | FR-ROLE | Sign up as reviewer with ALLOW_ROLE_SIGNUP on / off | on: 201 reviewer; off: role blocked | PASS | Abdur | 2026-12-13 |
| TC-AUTH-05 | FR-ROLE | Log in, then GET /auth/me | 200, same user | PASS | Abdur | 2026-12-13 |
| TC-AUTH-06 | FR-ROLE | Log in with wrong password and with unknown email | Same 401 message for both | PASS | Abdur | 2026-12-13 |
| TC-AUTH-07 | FR-ROLE | Call protected routes with no token and a bad token | 401 | PASS | Abdur | 2026-12-13 |
| TC-AUTH-08 | FR-ROLE | Customer calls reviewer endpoints | 403 | PASS | Abdur | 2026-12-13 |

### 2.2 Customer, payment, documents (`tests/applications.test.js`)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-CUST-01 | FR-CUST | Create 2 applications, list | Customer sees only own, both listed | PASS | Abdur | 2026-12-13 |
| TC-CUST-02 | FR-CUST | Create with short title and bad profile values | 400 with field details | PASS | Abdur | 2026-12-13 |
| TC-CUST-03 | FR-ROLE | Reviewer / owner create an application | 403 | PASS | Abdur | 2026-12-13 |
| TC-CUST-04 | FR-ROLE | Customer B reads / edits customer A's application | 404 (no existence leak) | PASS | Abdur | 2026-12-13 |
| TC-CUST-05 | FR-CUST | PATCH profile in draft | Fields merged | PASS | Abdur | 2026-12-13 |
| TC-PAY-01 | FR-CUST | Pay with bad method / bad card, then valid, then again | 400, 201 paid, 409 ALREADY_PAID | PASS | Abdur | 2026-12-13 |
| TC-PAY-02 | FR-CUST | Pay with card 0002 | 402 PAYMENT_DECLINED, stays draft | PASS | Abdur | 2026-12-13 |
| TC-CUST-06 | FR-CUST | Submit unpaid, then paid but incomplete, then no document | 402, 422 with fields, 422 documents | PASS | Abdur | 2026-12-13 |
| TC-CUST-07 | FR-CUST | Pay, upload, submit; then try edit | submitted, locked (409), visible to staff | PASS | Abdur | 2026-12-13 |
| TC-CUST-08 | FR-ROLE | Staff list and open draft / paid applications | Not listed, 404 | PASS | Abdur | 2026-12-13 |
| TC-DOC-01 | FR-CUST | Upload wrong type, too large; download as owner / other; delete | 400, 413, access rules, 204 | PASS | Abdur | 2026-12-13 |

### 2.3 Reviewer (`tests/reviewer.test.js`, T-E3)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-REV-01 | FR-REV | GET /reviewer/queue after one submit and one draft | Submitted listed with doc count, no report, no score; draft hidden | PASS | Abdur | 2026-12-13 |
| TC-REV-02 | FR-ROLE | Queue as customer, owner, no token; scope=everything | 403, 403, 401, 400 | PASS | Abdur | 2026-12-13 |
| TC-REV-03 | FR-REV | Claim a submitted application twice | in_review, reviewer assigned, second claim 200; moves from waiting to mine | PASS | Abdur | 2026-12-13 |
| TC-REV-04 | FR-REV | Reviewer 2 claims / scores / rejects reviewer 1's application | 409 ASSIGNED_TO_OTHER each time | PASS | Abdur | 2026-12-13 |
| TC-REV-05 | FR-ROLE | Claim as customer, owner; claim draft, missing id, non-numeric id | 403, 403, 404, 404, 404 | PASS | Abdur | 2026-12-13 |
| TC-REV-06 | FR-REV | GET /applications/:id/review as reviewer, owner, customer | Profile, documents (no stored file name), payment, checks, actions; owner has no actions; customer 403 | PASS | Abdur | 2026-12-13 |
| TC-REV-07 | FR-REV | PUT assessment with score -1, 101, "80", null, missing, NaN; bad comments | 400 per field; application not claimed | PASS | Abdur | 2026-12-13 |
| TC-REV-08 | FR-REV | Save score 72.46 with notes, then update to 90; read as owner | 72.5 saved, trimmed notes, auto-claim; one row, 90; owner reads; customer / owner write 403 | PASS | Abdur | 2026-12-13 |
| TC-REV-09 | FR-REV, FR-RPT | Claim, score, generate, release; customer reads report; edit score after | can_release true; customer 200 with 3 places and score; edit 409 ALREADY_RELEASED; listed in done | PASS | Abdur | 2026-12-13 |
| TC-REV-10 | FR-REV | Reject with short reason, as customer, valid; then customer view, generate, reject again, claim | 400, 403, rejected with reason; customer sees reason; report 409 APPLICATION_REJECTED; 409s | PASS | Abdur | 2026-12-13 |
| TC-REV-12 | FR-REV | DEF-01 regression: reviewer 2 generates and releases reviewer 1's claimed application | 409 ASSIGNED_TO_OTHER both; status, reviewer and report author unchanged; reviewer 1 can still release | PASS | Abdur | 2026-12-13 |
| TC-REV-11 | FR-DASH | Reviewer 2 scores a waiting application | Dashboard my_in_review and my_assessments_scored +1 | PASS | Abdur | 2026-12-13 |

### 2.4 Report, release gate, scoring (`tests/report.test.js`)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-SCORE-01 | FR-SCORE | Rank strong and weak profiles | 3 distinct countries, sorted, strong > weak, 0-100 | PASS | Abdur | 2026-12-13 |
| TC-RPT-01 | FR-RPT | Reviewer generates report, regenerates | 201, exactly 3 places ranked 1-3, disclaimer, unreleased; in_review | PASS | Abdur | 2026-12-13 |
| TC-RPT-02 | FR-ROLE | Generate on draft; as customer; as owner | 404, 403, 403 | PASS | Abdur | 2026-12-13 |
| TC-RPT-03 | FR-RPT | **Release gate:** customer reads before / after generate, before / after release | 403 until released, then 200; no `top_places` in blocked body; release needs score | PASS | Abdur | 2026-12-13 |
| TC-RPT-04 | FR-ROLE | Customer B reads customer A's released report | 404 | PASS | Abdur | 2026-12-13 |
| TC-RPT-05 | FR-RPT | Release without a generated report | 409 | PASS | Abdur | 2026-12-13 |

### 2.5 Dashboards and general (`tests/dashboard.test.js`)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-DASH-01 | FR-DASH | Open dashboard as each role through the workflow | Counts match each state | PASS | Abdur | 2026-12-13 |
| TC-DASH-02 | FR-DASH | New customer dashboard; no token | Empty own data; 401 | PASS | Abdur | 2026-12-13 |
| TC-GEN-01 | NFR | Unknown route; malformed JSON | JSON 404; 400 BAD_JSON, not 500 | PASS | Abdur | 2026-12-13 |

### 2.6 Reviewer pages end to end (`frontend/e2e/reviewer.spec.js`)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-E2E-REV-01 | FR-REV, FR-ROLE | Reviewer logs in; customer logs in and opens /reviewer | Reviewer lands on queue, new application in Waiting with Claim; customer redirected to /customer | PASS | Abdur | 2026-12-13 |
| TC-E2E-REV-02 | FR-REV, FR-RPT | Claim; save empty and 150; save 77.5 with notes; generate; release | Inline score errors; saved; release disabled until report; 3 places; Released and form locked; customer API reads report with score 77.5; listed in Completed | PASS | Abdur | 2026-12-13 |
| TC-E2E-REV-03 | FR-REV | Reject with no reason, 9 chars, then valid reason | Reject disabled until 10 chars; Rejected with reason; customer API shows status and reason | PASS | Abdur | 2026-12-13 |
| TC-E2E-REV-04 | FR-REV | Reviewer 2 opens an application reviewer 1 claimed | Not in Waiting; read-only notice; score disabled; no action buttons | PASS | Abdur | 2026-12-13 |
| TC-E2E-REV-05 | FR-REV | Open /reviewer/applications/999999 | "Application not available" message; Back to queue works | PASS | Abdur | 2026-12-13 |

Mutation check: with the UI score limit changed from 100 to 200, TC-E2E-REV-02 fails as expected (then restored).

### 2.7 Security and robustness (`tests/qa-security.test.js`, exploratory, T-E5)
FAIL rows are open defects. They are automated as `todo` tests: they run on every `npm test` and turn into normal passing tests once fixed.

| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-SEC-01 | NFR security | Call /auth/me with a forged token, an unsigned (alg none) token, an expired token, garbage, and "Bearer" alone | 401 for all | PASS | Abdur | 2026-12-13 |
| TC-SEC-02 | FR-ROLE | Customer token whose payload claims business_owner | Role read from the database: customer dashboard; reviewer queue 403 | PASS | Abdur | 2026-12-13 |
| TC-SEC-03 | NFR security | GET /applications?status=' OR 1=1 -- | No rows leaked; no SQL error | PASS | Abdur | 2026-12-13 |
| TC-SEC-04 | NFR uploads | Upload a file named ../../evil.pdf | Saved as evil.pdf; stored under a random UUID name in the upload folder | PASS | Abdur | 2026-12-13 |
| TC-SEC-05 | FR-CUST payment | Pay with amount_cents 1 and currency PKR in the body | Server fee and currency used (9900 USD) | PASS | Abdur | 2026-12-13 |
| TC-SEC-06 | FR-ROLE | Reviewer scores with an internal note; customer opens the application | No assessment and no note in the customer response | PASS | Abdur | 2026-12-13 |
| TC-SEC-07 | FR-ROLE | Owner lists documents, then tries claim, score, generate | 200 for read; 403 for each reviewer action | PASS | Abdur | 2026-12-13 |
| TC-SEC-08 | NFR passwords | Read /auth/me and an application as staff | No password field or bcrypt hash in any response | PASS | Abdur | 2026-12-13 |
| TC-SEC-09 | FR-AUTH-05 | Start with ALLOW_ROLE_SIGNUP unset; read .env.example | Role signup off by default and in the example file | FAIL (DEF-04) | Abdur | 2026-12-13 |
| TC-SEC-10 | NFR robustness | POST a 2 MB JSON body | 413 Payload Too Large | FAIL (DEF-05) | Abdur | 2026-12-13 |
| TC-SEC-11 | NFR validation | Title of 100,000 chars; name of 10,000 chars; unknown profile field | 400 for each | FAIL (DEF-06) | Abdur | 2026-12-13 |
| TC-SEC-12 | NFR validation | GET /applications?status=bogus | 400 | FAIL (DEF-07) | Abdur | 2026-12-13 |
| TC-SEC-13 | NFR uploads | Upload "MZ..." (not a PDF) as evil.pdf with type application/pdf | 400 | FAIL (DEF-08) | Abdur | 2026-12-13 |
| TC-SEC-14 | NFR passwords | Sign up with a 78-character password | 400 (bcrypt only uses the first 72 bytes) | FAIL (DEF-09) | Abdur | 2026-12-13 |
| TC-SEC-15 | NFR security | 30 wrong logins for one account | 429 after a few attempts | FAIL (DEF-10) | Abdur | 2026-12-13 |
| TC-SEC-16 | NFR security | GET /api/health and read headers | X-Content-Type-Options: nosniff (and no X-Powered-By) | FAIL (DEF-11) | Abdur | 2026-12-13 |

### 2.8 Planned (not run yet)
| ID | Requirement | Steps | Expected | Result | Tester | Date |
|----|-------------|-------|----------|--------|--------|------|
| TC-OWN-01 | FR-OWN | Owner edits criteria weights and saves | Saved; new reports use new weights; released reports unchanged | NOT RUN (T-B3) | | |
| TC-OWN-02 | FR-ROLE | Reviewer / customer call score config API | 403 | NOT RUN (T-B3) | | |
| TC-UI-01 | FR-ROLE | Log in as each demo user | Lands on own role dashboard; other role pages redirect | NOT RUN (frontend) | | |
| TC-UI-02 | FR-CUST | Customer creates, pays, uploads, submits in the UI | Each step shows status; errors shown per field | NOT RUN (frontend) | | |
| TC-UI-03a | FR-REV | Log in as reviewer; open queue; switch Waiting / My reviews / Completed | Lands on /reviewer; counts and rows match the API; empty-state text when a tab is empty | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-03b | FR-REV | Claim from queue; review page shows profile, checks, documents | Opens detail as In review; checks green for a complete application; document download returns the PDF | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-03c | FR-REV | Save score empty, then 150, then 82.5 with comments and recommendation | Inline error for empty and 150 (no request sent); 82.5 saved, "Last saved by" shown | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-03d | FR-REV, FR-RPT | Generate report, then Approve and release (confirm) | Top 3 places shown as draft; release enabled only with report + score; after release status Released and form locked | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-03e | FR-REV | Reject a waiting application: empty reason, then valid reason (confirm) | Reject disabled under 10 chars; status Rejected, reason shown; listed in Completed | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-03f | FR-ROLE | Log in as customer and open /reviewer/applications/1 | Redirected to /customer | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-03g | NFR | Review page and queue at 375 px width | Detail columns stack; queue table scrolls sideways; no console errors | PASS (manual) | Abdur | 2026-12-13 |
| TC-UI-04 | FR-OWN | Owner score configuration page | Validation, save, reload shows saved values | NOT RUN (T-A3) | | |
| TC-E2E-01 | All | Customer to reviewer to customer full walkthrough | Customer sees released report with 3 places | NOT RUN | | |
| TC-AI-01 | FR-AI | Reviewer requests AI draft | Draft labelled, not released, reviewer must approve | NOT RUN (optional T-B5) | | |

## 3. Defect log
| ID | Description | Severity | Owner | Status |
|----|-------------|----------|-------|--------|
| DEF-01 | A second reviewer can generate and release the report of an application another reviewer has claimed and scored. `reviewer_id` is then overwritten. Repro: reviewer A claims and scores; reviewer B calls `POST /applications/:id/report/generate` (201) and `/report/release` (200). Fix: in `reportController.generate` and `release`, reject with 409 `ASSIGNED_TO_OTHER` when `status = in_review` and `reviewer_id` is another user (`assertWorkable` in `reviewerController.js` does this check). | Major | Huthaifah (T-C6); fixed by Abdur | Fixed, retested (TC-REV-12) 2026-12-13 |
| DEF-02 | For a rejected application, `GET /applications/:id/report` tells the customer "Your report has not been released yet. It is released after an assessor reviews it." That is misleading: it will never be released. Suggest a separate message (or 409 `APPLICATION_REJECTED`) when status is `rejected`. | Minor | Huthaifah (T-C6); fixed by Abdur | Fixed: customer now gets 409 `APPLICATION_REJECTED`; retested (TC-REV-10) 2026-12-13 |
| DEF-03 | Scoring ties: a strong profile (age 29, master, 6 years, advanced language, 22,000 USD) scores 100 for Canada, Australia and Germany, so the top 3 order is not meaningful. Seen on the review page for demo application #1. Suggest finer fit steps or a tie-breaker. | Minor | Alhassan (T-B3) | Open |
| DEF-04 | Anyone can sign up as reviewer or business_owner: `ALLOW_ROLE_SIGNUP` defaults to true in `config/env.js` and is true in `.env.example`. Breaks FR-AUTH-05 (staff accounts created by the owner only). Repro: `POST /auth/signup` with `role: "business_owner"` returns 201. Fix: default false, set false in `.env.example`; keep true only for local demo. Test: TC-SEC-09. | **Critical** | Huthaifah (T-C3) | Open |
| DEF-05 | A JSON body over 1 MB returns 500 INTERNAL instead of 413. `errorHandler` does not handle `entity.too.large`. Test: TC-SEC-10. | Minor | Huthaifah (T-C3) | Open |
| DEF-06 | No maximum length on text input: title of 100,000 chars and name of 10,000 chars accepted; unknown profile fields of any size are stored. Fix: max lengths (for example title 120, name 100, text fields 2000) and reject unknown profile keys. Test: TC-SEC-11. | Minor | Alhassan (T-B4 validation) with Huthaifah | Open |
| DEF-07 | `GET /applications?status=bogus` returns 200 with an empty list instead of 400. Test: TC-SEC-12. | Minor | Huthaifah (T-C4) | Open |
| DEF-08 | Uploads are checked by extension and declared type only. A non-PDF file named `.pdf` is accepted (no content check, no virus-scan placeholder, NFR-03). Fix: check the first bytes (`%PDF`, PNG, JPEG signatures). Test: TC-SEC-13. | Minor | Huthaifah (T-C4) | Open |
| DEF-09 | Passwords longer than 72 bytes are accepted, but bcrypt only uses the first 72, so a different password with the same first 72 characters logs in. Fix: reject passwords over 72 bytes. Test: TC-SEC-14. | Minor | Huthaifah (T-C3) | Open |
| DEF-10 | No login rate limit: 30 wrong passwords in a row all return 401 and the right password still works at once. Fix: limit failed logins per email/IP (429). Test: TC-SEC-15. | Minor | Huthaifah (T-C3) | Open |
| DEF-11 | No security headers (`X-Content-Type-Options`, `Content-Security-Policy`, etc.). Fix: add `helmet`. Test: TC-SEC-16. | Minor | Huthaifah (T-C1) | Open |

## 4. Summary (pass/fail counts, open risks)
Full regression on 2026-12-13: `npm test` in backend, `npm run build` and `npm run test:e2e` in frontend.

| Suite | Cases | Pass | Fail | Open defect (todo) |
|-------|-------|------|------|--------------------|
| auth.test.js | 9 | 9 | 0 | 0 |
| applications.test.js | 11 | 11 | 0 | 0 |
| dashboard.test.js | 4 | 4 | 0 | 0 |
| report.test.js | 6 | 6 | 0 | 0 |
| reviewer.test.js | 12 | 12 | 0 | 0 |
| qa-security.test.js | 16 | 8 | 0 | 8 |
| **Total API** | **58** | **50** | **0** | **8** |
| e2e/reviewer.spec.js (browser) | 5 | 5 | 0 | 0 |
| **Total automated** | **63** | **55** | **0** | **8** |

Manual UI cases for the reviewer pages: 7 run, 7 pass (TC-UI-03a to g).
Planned cases: 7 not run (waiting for score configuration API, customer and owner pages, and the optional AI agent).

**Defects:** 11 found. 2 fixed and retested (DEF-01 Major, DEF-02 Minor). 9 open: 1 Critical (DEF-04), 8 Minor (DEF-03, DEF-05 to DEF-11).

**Release readiness (exit criteria, section 1.5):** not met yet.
- DEF-04 (Critical) must be fixed before release.
- Customer pages, owner pages and score configuration are not pushed, so TC-UI-01, 02, 04, TC-OWN-01, 02 and the full walkthrough TC-E2E-01 have not run.

**Open risks**
- Frontend for customer and owner not pushed yet; the shared shell in `frontend/` may conflict with Zaid's scaffold (T-D1) at merge.
- Score configuration API (T-B3) not merged; scoring uses seeded default weights, and DEF-03 makes the top-3 order unreliable for strong profiles.
- Numbered FR IDs not final; traceability links are by FR group for now.
