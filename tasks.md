# Tasks and 6-Hour Timeline

**Owner:** Huthaifah (Manager) | Team: 5 people working in parallel | Total: 6:00 hours (T+0:00 to T+6:00)

## 1. Team and primary focus

| Person | AI-DLC role | Primary focus | Secondary |
|--------|-------------|---------------|-----------|
| **Ahsan** | Product Owner | intent, BRD, domain content, Business Owner pages, acceptance, SRS | release checklist |
| **Alhassan Mustafa** | Analyst | API contract and data model, FRD/specs, scoring engine, validation, AI agent | SRS FRD part |
| **Huthaifah** | Developer + Manager | repo, DB, auth API, applications/payment API, dashboard API, report and release gate | project tracking, merges |
| **Zaid** | Developer + Manager | frontend foundation, auth UI, customer pages, dashboards UI, report view | UI polish |
| **Abdur Rehman** | QA | test plan, reviewer API and pages, test execution, defects | acceptance tests with PO |

Everyone is flexible. If someone finishes early, pull from the **Backlog / helping** list (section 6). Each person has about 5.5 working hours plus the 30-minute kickoff.

## 2. Working rules
- **Contract first.** The API contract (T-B1 + T-C2, done by 1:15) lets frontend and backend work at the same time. Until the real API is merged (about 3:30), the frontend uses mock responses from the contract.
- **Git.** One branch per person per task (`feature/<module>-<name>`), small commits, merge to `main` through Huthaifah. Pull `main` at the start of every slot.
- **Rolling QA.** Abdur tests each module as it merges. Testing is not left until the end.
- **Sync points (10 min, all):** 1:30, 3:00, 4:30. Each person says what is done, what is blocked and what they need.
- **Definition of done:** works end to end, covered by at least one test case, linked to an FR ID, merged to `main`.

## 3. Timeline at a glance

| Time | Ahsan (PO) | Alhassan (Analyst) | Huthaifah (Dev/Mgr) | Zaid (Dev/Mgr) | Abdur (QA) |
|------|-----------|--------------------|---------------------|----------------|------------|
| **0:00-0:30** | Kickoff (all): confirm stack, scoring model, split, branches | | | | |
| **0:30-1:15** | A1 intent + BRD | B1 data model + API contract | C1 repo init and push; C2 co-write contract | D1 frontend scaffold, routing, API client | E1 test plan, test tooling |
| **1:15-2:00** | A2 domain seed content (to 1:45), then A3 starts | B2 FRD, user stories, AC (to 2:15) | C3 DB schema, seed, auth API (to 2:15) | D2 login/signup pages, route guards | E2 fixtures, auth smoke tests |
| **1:30** | **SYNC 1** | | | | |
| **2:00-3:30** | A3 score configuration page | B3 scoring engine + score-config API (2:15-3:30) | C4 applications API, uploads, mock payment (2:15-3:30) | D3 customer pages (2:00-3:30) | E3 reviewer API (2:00-3:30) |
| **3:00** | **SYNC 2** | | | | |
| **3:30-4:15** | A4 owner dashboard UI (3:15-4:00) | B4 validation rules + report builder (3:30-4:15) | C5 dashboard stats API (3:30-4:15) | D4 payment UI + customer dashboard (3:30-4:15) | E4 reviewer pages (3:30-4:30) |
| **4:15-5:00** | A5 PO acceptance review (4:00-4:45) | B5 optional AI draft agent (4:15-5:00) | C6 report generation + release gate (4:15-5:00) | D5 report view + reviewer dashboard UI (4:15-5:00) | E5 execute tests, log defects (4:30-5:15) |
| **4:30** | **SYNC 3** | | | | |
| **5:00-5:30** | A6 assemble SRS (4:45-5:30) | B6 help SRS, FR traceability (5:00-5:30) | C7 integration and bug fixes | D6 UI polish and validation states | E6 regression and retest (5:15-5:45) |
| **5:30-6:00** | A7 release checklist, README, demo | B7 final specs/design sync (5:30-6:00) | C8 run docs, final push, tag release | D7 E2E walkthrough, screenshots, UI fixes | E7 finalize test-results.md (5:45-6:00) |

## 4. Detailed task list

Time is `T+h:mm`. "Needs" lists what must be finished first.

### Ahsan, Product Owner (5.5 h)
| ID | Task | Time | Min | Needs | Output |
|----|------|------|-----|-------|--------|
| T-A1 | Finalize intent.md; write BRD (objectives, stakeholders, scope in/out, success metrics, assumptions) | 0:30-1:15 | 45 | Kickoff | intent.md; BRD text for SRS |
| T-A2 | Domain content: list of candidate destinations and pathways (8-10), scoring criteria with default weights, report wording | 1:15-1:45 | 30 | A1 | `backend/src/config/seed-pathways.json` |
| T-A3 | **Business Owner: score configuration page** (criteria, weights, thresholds; save and load) | 1:45-3:15 | 90 | D1, B3 API (mock until 3:30) | `frontend/src/pages/owner/ScoreConfig` |
| T-A4 | **Owner dashboard UI**: total assessments done, in process, revenue (simulated) | 3:15-4:00 | 45 | C5 | `pages/owner/Dashboard` |
| T-A5 | PO acceptance review of finished modules against AC; log defects with Abdur | 4:00-4:45 | 45 | modules merged | accepted AC list |
| T-A6 | Assemble docs/SRS.md (BRD + FRD + acceptance criteria + traceability) | 4:45-5:30 | 45 | B2, A1 | docs/SRS.md |
| T-A7 | release-checklist.md ticked, README, demo script and demo accounts | 5:30-6:00 | 30 | all | release-checklist.md, README.md |

### Alhassan Mustafa, Analyst (5.5 h)
| ID | Task | Time | Min | Needs | Output |
|----|------|------|-----|-------|--------|
| T-B1 | design.md: ERD/data model, status workflow, then API contract (with Huthaifah, from 0:50) | 0:30-1:15 | 45 | Kickoff | design.md sections 3-5 |
| T-B2 | specs.md: FRD, user stories, Given/When/Then AC per FR (Must/Should/Could) | 1:15-2:15 | 60 | A1 | specs.md |
| T-B3 | **Scoring engine** (weighted score per destination, rank, top 3) and **score-config API** | 2:15-3:30 | 75 | C3, A2 seed | `backend/src/services/scoring`, config routes |
| T-B4 | Information validation rules (required fields, document types, completeness) and report content builder | 3:30-4:15 | 45 | B3, C4 | `services/validation`, report template |
| T-B5 | **Optional:** AI agent: "Generate draft" endpoint producing a draft assessment from customer data (LLM call or templated fallback) | 4:15-5:00 | 45 | B4, E3 | `services/aiDraft`, reviewer button hook |
| T-B6 | Help assemble SRS; build FR -> design -> test traceability matrix | 5:00-5:30 | 30 | B2, E1 | traceability table |
| T-B7 | Final sync of specs.md and design.md with what was built | 5:30-6:00 | 30 | all | updated specs/design |

### Huthaifah, Developer and Manager (5.5 h)
| ID | Task | Time | Min | Needs | Output |
|----|------|------|-----|-------|--------|
| T-C1 | Repo setup: `git init`, first commit, `main`, remote `huthaifah303/SE-Project`, push; branch conventions; backend scaffold (Express, config, error handler) | 0:30-0:50 | 20 | Kickoff | repo live on GitHub |
| T-C2 | Co-write API contract with Alhassan (endpoints, roles, payloads) | 0:50-1:15 | 25 | B1 | design.md section 5 |
| T-C3 | DB schema, migrations, seed users for 3 roles; **auth API** (signup, login, JWT, bcrypt, role middleware) | 1:15-2:15 | 60 | C2 | auth routes and middleware |
| T-C4 | **Applications API**: create/list/get (multiple per customer), status workflow, document upload and download, mock payment confirm | 2:15-3:30 | 75 | C3 | applications, documents, payments routes |
| T-C5 | **Dashboard stats API** for Customer, Reviewer, Owner | 3:30-4:15 | 45 | C4, E3 | `/dashboard/*` routes |
| T-C6 | **Report generation** (pathway options, top 3) and **release gate** (customer sees report only after reviewer approval) | 4:15-5:00 | 45 | B3, B4, E3 | report routes |
| T-C7 | Integration, merge conflicts, bug fixes from QA | 5:00-5:30 | 30 | E5 | stable `main` |
| T-C8 | Run instructions in README, `.env.example`, final push, tag v1.0 | 5:30-6:00 | 30 | all | release tag |
| Mgmt | Run syncs at 1:30, 3:00, 4:30; keep this file's status column current | ongoing | (inside slots) | | |

### Zaid, Developer and Manager (5.5 h)
| ID | Task | Time | Min | Needs | Output |
|----|------|------|-----|-------|--------|
| T-D1 | Frontend scaffold (React + Vite), routing, layout, shared components, API client with mock mode | 0:30-1:15 | 45 | Kickoff | `frontend/` base |
| T-D2 | Login and signup pages, auth context, **role-based route guards** | 1:15-2:00 | 45 | D1, C3 (mock until 2:15) | `pages/auth`, `context/` |
| T-D3 | **Customer pages**: multi-step submit application (profile + evidence upload), my applications list, application detail and status | 2:00-3:30 | 90 | D2, contract | `pages/customer` |
| T-D4 | Payment UI (simulated) and **customer dashboard** (own applications and status) | 3:30-4:15 | 45 | C4, C5 | payment page, dashboard |
| T-D5 | **Released report view** (top 3 places, pathway options) and **reviewer dashboard UI** | 4:15-5:00 | 45 | C6, C5 | report page, reviewer dashboard |
| T-D6 | UI polish: form validation, loading/error states, responsive check | 5:00-5:30 | 30 | D3-D5 | polished UI |
| T-D7 | End-to-end walkthrough of all 3 roles, screenshots for docs, UI bug fixes | 5:30-6:00 | 30 | all | screenshots |

### Abdur Rehman, QA (5.5 h)
| ID | Task | Time | Min | Needs | Output |
|----|------|------|-----|-------|--------|
| T-E1 | Test plan, test case matrix skeleton from AC, set up test tooling (Jest/Supertest or equivalent) | 0:30-1:15 | 45 | Kickoff | test-results.md sections 1-2 |
| T-E2 | Test fixtures (demo users, sample applications and files); auth smoke tests against the contract | 1:15-2:00 | 45 | C2 | `backend/tests/` |
| T-E3 | **Reviewer API**: list assigned/pending applications, view customer data, submit assessment and score, approve or reject for release | 2:00-3:30 | 90 | C3, B3 | reviewer routes |
| T-E4 | **Reviewer pages**: queue, customer data view, assessment form with score, release button, "Generate AI draft" button (if B5 done) | 3:30-4:30 | 60 | E3, B3 | `pages/reviewer` |
| T-E5 | Execute test cases (API and UI) on merged modules, log defects | 4:30-5:15 | 45 | modules merged | defect log |
| T-E6 | Regression and retest of fixes; verify release gate | 5:15-5:45 | 30 | C7 | updated results |
| T-E7 | Finalize test-results.md (summary, pass/fail counts, open risks) | 5:45-6:00 | 15 | E6 | test-results.md |

## 5. Load check
| Person | Kickoff | Work | Total |
|--------|---------|------|-------|
| Ahsan | 0:30 | 5:30 | 6:00 |
| Alhassan | 0:30 | 5:30 | 6:00 |
| Huthaifah | 0:30 | 5:30 | 6:00 |
| Zaid | 0:30 | 5:30 | 6:00 |
| Abdur | 0:30 | 5:30 | 6:00 |

Roles are balanced: documentation-heavy people (Ahsan, Alhassan) take a feature each, and QA takes the reviewer module so the two backend and frontend leads stay on the critical path.

## 6. Backlog and helping (use when ahead of schedule)
- Alhassan or Ahsan: help Zaid with customer pages or form validation.
- Zaid: help Abdur with reviewer pages.
- Abdur: help Huthaifah with API bugs once tests find them.
- Everyone: demo data, error messages, README screenshots.

## 7. Risks and cut line
| Risk | Check at | Action |
|------|----------|--------|
| Contract changes break the frontend | 1:30 | Freeze contract at 1:15; changes announced at syncs only |
| Backend not ready for frontend at 3:30 | 3:00 | Zaid keeps mock mode; Huthaifah prioritizes applications API |
| Scoring engine late | 3:00 | Use fixed default weights; owner config page saves but engine reads defaults |
| Behind schedule at 4:15 | 4:30 | **Cut optional AI agent (T-B5)** and reassign Alhassan to testing and docs |
| Documentation left to the end | 4:00 | SRS pieces (A1, B2, E1) are written in the first 2 hours, so only assembly remains |

## 8. Status (update during the work)
| Task | Status |
|------|--------|
| T-C1 repo setup, backend scaffold | Scaffold done; repo pushed to GitHub |
| T-C2 API contract | Done (design.md section 5) |
| T-C3 DB schema, seed, auth API | Done, tested |
| T-C4 applications, uploads, mock payment | Done, tested |
| T-C5 dashboard stats API | Done, tested |
| T-C6 report generation + release gate | Done, tested (uses default scoring engine, see note) |
| T-C7 integration and bug fixes | Waiting for the frontend and reviewer API |
| T-C8 run docs, tag v1.0 | README run instructions done; tag pending |
| T-E1 test plan, test tooling | Done (test-results.md sections 1-2; `node --test`) |
| T-E2 fixtures, auth smoke tests | Done (tests/helpers.js fixtures; auth suite passes) |
| T-E3 reviewer API | Done, tested (11 cases, branch `Abdur-Working`); DEF-01, DEF-02 logged for T-C6 |
| T-E5 execute tests, log defects | Done for merged backend + reviewer pages: 16 security cases, 5 browser E2E, 11 defects logged. Customer/owner/score-config pages still to test when pushed |
| T-E6 regression and retest | First pass done (DEF-01, DEF-02 retested). Repeat after each merge |
| T-E7 finalize test-results.md | Current summary written; final update after the last merge |
| T-E4 reviewer pages | Done, tested manually (queue, review page, score, report, release, reject). Includes a minimal Vite + React shell (login, route guards, API client) until T-D1 lands; reviewer code is in `frontend/src/pages/reviewer` |
| Everything else | Not started |

Notes on overlap with other owners:
- `backend/src/services/scoring.js` is a working default engine so the report endpoint runs end to end. Alhassan (T-B3) owns it and can replace it if `rankDestinations()` keeps the same inputs and output.
- `backend/src/services/profileRules.js` holds basic validation. Alhassan (T-B4) can extend it.
- The `assessments` table exists. Abdur (T-E3) builds the reviewer endpoints that write to it. Tests insert rows directly.
- Seed destinations in `backend/src/config/seed.js` are placeholders for Ahsan's real content (T-A2).
