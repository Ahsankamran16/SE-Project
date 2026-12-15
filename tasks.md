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

## 8. Status (updated 2026-12-15)

Legend: Done = built and covered by automated tests on branch `integration`. "On main" is stated where it differs.

| Task | Status |
|------|--------|
| T-A1 intent, BRD | Done (BRD in docs/SRS.md section 2, from Ahsan's SRS) |
| T-A2 domain content | Done: 8 illustrative destinations seeded. Ahsan's research links and pathway steps (`ahsan-work/`) are not yet used in reports |
| T-A3 owner score configuration page | Done (`/owner/score-config`), e2e TC-E2E-OWN-02, 03 |
| T-A4 owner dashboard UI | Done (`/owner`), e2e TC-E2E-OWN-01 |
| T-A5 PO acceptance review | Not done: waiting for Ahsan |
| T-A6 SRS | Done (docs/SRS.md: BRD, FRD, NFR, stories, traceability) |
| T-A7 release checklist, README | Done except the items that need people (see release-checklist.md) |
| T-B1 design.md | Done |
| T-B2 specs.md | Done (merged on main, PR #4) |
| T-B3 scoring engine, score-config API | Done (main, PR #5); DEF-03 tie-breaker added on `integration` |
| T-B4 validation rules | Done; DEF-06 length limits and unknown-field check on `integration` |
| T-B5 AI draft (optional) | Done: `POST/GET /applications/:id/ai-draft`, reviewer panel, template fallback, optional model call |
| T-B6 traceability matrix | Done (specs.md section 12, every row linked to tests) |
| T-B7 specs and design sync | Done 2026-12-15 |
| T-C1 repo setup | Done |
| T-C2 API contract | Done (design.md section 5) |
| T-C3 DB schema, seed, auth API | Done; DEF-04, 09, 10, 11 fixed (PR #3) |
| T-C4 applications, uploads, mock payment | Done; DEF-05, 07, 08 fixed (PR #3) |
| T-C5 dashboard stats API | Done |
| T-C6 report generation and release gate | Done |
| T-C7 integration and bug fixes | Done locally on `integration` (main + PR #3 + customer pages, 16 misplaced files moved into `frontend/src`). **Not pushed or merged** |
| T-C8 run docs, tag v1.0 | README done; tag v1.0 pending merge to main |
| T-D1 frontend scaffold | Done (Zaid's customer app merged with the shared shell) |
| T-D2 auth pages, route guards | Done |
| T-D3 customer pages | Done (Zaid; on main at repo root, correct location on `integration`) |
| T-D4 payment UI, customer dashboard | Done |
| T-D5 report view, reviewer dashboard UI | Report view done; the reviewer dashboard is the queue page (counts per scope), no separate stats page |
| T-D6 UI polish | Done: Trust & Authority Navy theme, validation messages, loading and error states |
| T-D7 walkthrough, screenshots | Browser walkthroughs automated; screenshots for docs not taken |
| T-E1 to T-E7 QA | Test plan, reviewer API and pages, 95 automated cases pass. Abdur still has to retest DEF-03 to DEF-11 and do one manual walkthrough |

Not built (not in the task plan or SRS Must list): forgot-password by email, PDF export of the report, email notifications, a separate audit-log table.

Notes on overlap with other owners:
- `backend/src/services/scoring.js` is owned by Alhassan; the engine can be replaced if `rankDestinations()` keeps the same inputs and output.
- Seed destinations in `backend/src/config/seed.js` are illustrative.
