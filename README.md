# SE-Project: Relocation Pathway Assessment Platform

A web application where customers pay for an assessment of possible relocation (migration) pathways, submit profile
information and supporting evidence, and receive a reviewer-approved report recommending the 3 best places to relocate.

Built with the AI-DLC workflow (Inception -> Construction -> Operations).

## Repository layout
| Path | Purpose |
|------|---------|
| intent.md | Project intent and goals |
| specs.md | Functional specs, user stories, acceptance criteria |
| design.md | Architecture, data model, API contract, UI flow |
| tasks.md | Task breakdown, owners and 6-hour timeline |
| test-results.md | Test plan, cases, execution results, defects |
| release-checklist.md | Pre-release and release checklist |
| docs/SRS.md | SRS: BRD + FRD + acceptance criteria |
| backend/ | API server |
| frontend/ | Web client |
| aidlc-docs/ | AI-DLC state, team roles, audit log |

## Run the backend
Requires Node.js 20 or newer.

```bash
cd backend
npm install
cp .env.example .env     # on Windows PowerShell: Copy-Item .env.example .env
npm start                # http://localhost:4000/api   (npm run dev to auto-restart)
npm test                 # 58 tests (8 are open-defect todos), no extra setup
```

The database (SQLite, `backend/data/app.db`) and upload folder are created on first start, with default scoring
criteria, 8 illustrative destinations and demo accounts.

| Demo account | Role | Password |
|---|---|---|
| customer@demo.com | Customer | Password123! |
| reviewer@demo.com | Reviewer | Password123! |
| owner@demo.com | Business Owner | Password123! |

**Staff accounts:** public signup creates customers only (`ALLOW_ROLE_SIGNUP=false` is the default). The Business Owner creates reviewers and other owners with `POST /api/users`. If your local `backend/.env` was copied from an older `.env.example` and says `ALLOW_ROLE_SIGNUP=true`, change it to `false`.

Set `SEED_DEMO=false` and a long random `JWT_SECRET` for anything other than local development.
The full API list is in design.md section 5. Payment is simulated: a card ending in `0002` is declined, any other 4 digits succeed.
Seed destination data is illustrative, not official immigration criteria.

## Run the frontend
Start the backend first, then in a second terminal:

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173  (/api is proxied to http://localhost:4000)
```

End-to-end tests (Playwright, uses the installed Microsoft Edge; starts its own servers on 4100 / 5174):

```bash
cd frontend
npm run test:e2e
```

Log in with a demo account above. Reviewer pages: `/reviewer` (queue) and `/reviewer/applications/:id` (review).
