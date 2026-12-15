# Release Checklist

**Owner:** Ahsan (with Huthaifah) | **Status:** In progress, checked 2026-12-15 on branch `integration`. Items marked [ ] need a person or a merge.

## Verified (by running it)
- [x] All API tests pass: 83 of 83 (`cd backend && npm test`)
- [x] Browser tests pass: 12 of 12 (`cd frontend && npm run test:e2e`)
- [x] Frontend production build passes (`npm run build`) and is deployable: SPA fallback for Vercel and Netlify, `VITE_API_URL` template, CORS checked against a separate backend (README, Deploy the frontend)
- [x] Report release gate verified: customer gets 403 until a reviewer releases (TC-RPT-03, TC-E2E-CUST-01); AI draft cannot release (ai-draft.test.js)
- [x] Seed/demo accounts for all 3 roles documented (README)
- [x] No secrets committed: `.env` and database files are git-ignored; `.env.example` provided; model API key is read from the server environment only
- [x] Role signup is off by default; owner creates staff accounts
- [x] SRS (BRD, FRD, acceptance criteria, traceability) complete in docs/SRS.md
- [x] intent.md, specs.md, design.md, tasks.md, test-results.md updated 2026-12-15
- [x] No open Critical or Major defects in the log (DEF-01 to DEF-11 fixed)

## Needs a person
- [ ] Choose the hosts, deploy the backend, set `VITE_API_URL` and `CORS_ORIGIN`, then do the post-deploy check in the README
- [ ] Abdur retests DEF-03 to DEF-11 and runs one manual walkthrough (TC-E2E-01)
- [ ] Product Owner (Ahsan) accepts the Must requirements and the acceptance criteria (T-A5)
- [ ] Merge PR #3 (backend fixes) and PR #6 (customer pages), or push and merge `integration`, so `main` has all of it
- [ ] README run instructions verified on a clean machine
- [ ] Demo script rehearsed
- [ ] Tag v1.0 on `main`

## Known gaps to state at the demo
- Payment is simulated; the AI model call is optional and needs `ANTHROPIC_API_KEY`
- Not built: forgot password, PDF export, email notifications, separate audit-log table
- Country scoring requirements are illustrative, not official immigration criteria
