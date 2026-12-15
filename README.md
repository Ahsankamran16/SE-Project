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
npm test                 # 83 tests, no extra setup
```

The database (SQLite, `backend/data/app.db`) and upload folder are created on first start, with default scoring
criteria, 8 illustrative destinations and demo accounts.

| Demo account | Role | Password |
|---|---|---|
| customer@demo.com | Customer | Password123! |
| reviewer@demo.com | Reviewer | Password123! |
| owner@demo.com | Business Owner | Password123! |

**Staff accounts:** public signup creates customers only (`ALLOW_ROLE_SIGNUP=false` is the default). The Business Owner creates reviewers and other owners with `POST /api/users`. If your local `backend/.env` was copied from an older `.env.example` and says `ALLOW_ROLE_SIGNUP=true`, change it to `false`.

Optional AI draft for reviewers: set `ANTHROPIC_API_KEY` (and optionally `AI_MODEL`) in `backend/.env`. Without a key a local template draft is used and nothing leaves the server. The key is never sent to the browser.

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

Log in with a demo account above. Each role lands on its own area:

| Role | Pages |
|---|---|
| Customer | `/customer` dashboard, `/customer/apply`, `/customer/applications`, detail, pay, report |
| Reviewer | `/reviewer` queue, `/reviewer/applications/:id` review (score, AI draft, report, release, reject) |
| Business Owner | `/owner` dashboard, `/owner/score-config`, `/owner/staff` |

The page list is in design.md section 7.

## Deploy the frontend
The frontend is a static single-page app (`npm run build` creates `frontend/dist`). The backend is a separate Node service and must be deployed first, because the frontend needs its address.

1. **Deploy the backend** (any Node 20+ host with a persistent disk, because SQLite and uploads are files). Set: `NODE_ENV=production`, a long random `JWT_SECRET` (the server refuses to start in production without it), `SEED_DEMO=false` unless you want the demo accounts, and `CORS_ORIGIN=https://your-frontend-domain` (comma separated for several).
2. **Build the frontend with the backend address**, which is baked in at build time:
   ```bash
   cd frontend
   npm ci
   VITE_API_URL=https://your-backend-domain/api npm run build     # PowerShell: $env:VITE_API_URL="..."; npm run build
   ```
3. **Publish `frontend/dist`** on a static host. Settings that matter are already in the repo:

| Host | Setup |
|---|---|
| Vercel | Root directory `frontend`, env var `VITE_API_URL`. `vercel.json` sets the build and the deep-link fallback |
| Netlify | Base directory `frontend`, env var `VITE_API_URL`. `netlify.toml` and `public/_redirects` set the build and the fallback |
| Any other static host | Upload `dist`; make every unknown path serve `index.html` (needed for links such as `/reviewer`) |

Without `VITE_API_URL` the app calls `/api` on its own domain, so then the host must forward `/api` to the backend. Template: `frontend/.env.example`.

**Check after deploying:** open the site, log in, and reload on a deep link such as `/customer/applications`. A "blocked by CORS policy" message in the browser console means `CORS_ORIGIN` on the backend does not match the frontend's exact address (scheme, domain, no trailing slash).

## Deploy the backend on Render
`render.yaml` in the repo root describes the service, so setup is mostly clicks:

1. render.com > **New > Blueprint** > connect this GitHub repo > pick the branch (`main`) > **Apply**.
2. When asked for `ANTHROPIC_API_KEY`, leave it empty (the AI draft then uses the local template).
3. Wait for the deploy to show **Live**, then open `https://<service>.onrender.com/api/health`. It should return `{"status":"ok"}`.
4. On the frontend (Vercel) set `VITE_API_URL=https://<service>.onrender.com/api` and redeploy (see "Deploy the frontend").

Notes: the free plan sleeps after about 15 minutes without traffic, so the first request after a pause takes up to a minute. Its disk is temporary, so a restart gives a fresh database with the three demo accounts. `TRUST_PROXY=1` is set so the login limiter sees real client IPs behind Render's proxy. If you change the frontend address, update `CORS_ORIGIN` to match exactly.
