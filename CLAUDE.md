# Project workflow: AI-DLC

This project follows the AI-Driven Development Life Cycle (Inception -> Construction -> Operations).

- Track progress in `aidlc-docs/aidlc-state.md`; update it and its audit log after each stage.
- Team roles and approvers: `aidlc-docs/team.md`.
- Work one stage at a time. Present each stage's artifact, then wait for approval from the responsible role before moving on.
- Ask clarifying questions before writing requirements; do not assume.
- Put all generated documentation under `aidlc-docs/`; application code goes outside it.
Here is your complete CLAUDE.md — ready to paste in the root of your GitHub repo. This is made for a 4-5 person team and covers all your required modules + SRS / BRD / FRD structure.markdown# CLAUDE.md — Relocation Pathway Assessment Platform

> **Project Name:** ReloAssess — Migration Pathway Assessment Platform
> **Team Size:** 4-5 Persons
> **Repo Structure:** `intent.md`, `specs.md`, `design.md`, `tasks.md`, `test-results.md`, `release-checklist.md`, `CLAUDE.md`

---

## 1. PROJECT INTENT (Summary of intent.md)

Build a web application where interested customers pay for an assessment of possible relocation pathways.

Customers submit profile information + supporting evidence. The system validates information, calculates scores, and prepares pathway options. An authorized assessor (Reviewer) reviews the result before report release.

The system recommends **3 best places for relocation** based on score.

**Initial Scope:** Assessment only. Excludes actual application filing / visa filing.
**Out of Scope:** Visa filing, government submission, legal advice, job placement guarantee.

---

## 2. BUSINESS REQUIREMENTS (BRD)

### 2.1 Business Goals
1. Monetize paid assessments for relocation pathways.
2. Standardize assessment with configurable scoring.
3. Reduce reviewer time via AI draft report (optional).
4. Ensure human approval before any report release.

### 2.2 Stakeholders
- **Customer:** Pays, submits profile + documents, views status & final report.
- **Business Owner:** Configures pathways, score rules, pricing, manages reviewers, views business analytics.
- **Reviewer / Assessment Person:** Reviews customer data, validates evidence, edits AI draft, assigns final score, releases report.
- **System / AI Agent (Optional):** Reads customer data, builds draft assessment report for reviewer on request.

### 2.3 Business Rules
- BR-01: No assessment starts without confirmed payment.
- BR-02: One customer can submit MULTIPLE applications.
- BR-03: Every application must get exactly 3 recommended pathways in final report (or explicit "Not Eligible" with reason).
- BR-04: Final report is released ONLY after Reviewer approval. AI can never auto-release.
- BR-05: Score configuration can ONLY be changed by Business Owner.
- BR-06: Reviewer cannot change score configuration or pricing.
- BR-07: Customer can only see his own applications/documents.
- BR-08: All documents, scores, and report versions must be auditable (who changed what, when).

---

## 3. FUNCTIONAL REQUIREMENTS (FRD) - Least Modules

### Module 1: Auth - Login / Signup (Email + Password)
- FR-AUTH-01: Signup with email, password, full name, role selection (Customer only at signup).
- FR-AUTH-02: Login with email + password.
- FR-AUTH-03: Password hashing (bcrypt/argon2), JWT/session, logout.
- FR-AUTH-04: Roles are FIXED: `CUSTOMER`, `BUSINESS_OWNER`, `REVIEWER`. No custom roles.
- FR-AUTH-05: Business Owner / Reviewer accounts created by Business Owner only (no public signup for those roles).
- FR-AUTH-06: Forgot password via email link.

### Module 2: Dashboards (Role-based)
- FR-DASH-01: **Customer Dashboard:** Total applications, In-Process, Completed, Paid/Unpaid, latest status.
- FR-DASH-02: **Business Owner Dashboard:** Total assessments done, in-process, pending payment, revenue, reviewer workload, conversion.
- FR-DASH-03: **Reviewer Dashboard:** Assigned applications, pending review, in-review, completed, due/overdue.

### Module 3: Customer Pages
- FR-CUST-01: Create new application (multi-step form).
- FR-CUST-02: Profile fields: Age, Education, Work Experience, Language Test, Funds, Family, Target Countries, Work/Study/Business preference.
- FR-CUST-03: Upload supporting evidence (Passport, Degree, Experience Letter, Bank Statement, Language Certificate).
- FR-CUST-04: View all my applications with status timeline: `DRAFT -> PAYMENT_PENDING -> PAID -> UNDER_REVIEW -> ASSESSMENT_DONE -> REPORT_RELEASED`.
- FR-CUST-05: View application detail, documents, payment status, final report (PDF download after release).
- FR-CUST-06: Edit application only in DRAFT / PAYMENT_PENDING state.

### Module 4: Payment
- FR-PAY-01: Pay per application (mock payment for MVP, Stripe/JazzCash/Easypaisa later).
- FR-PAY-02: Payment confirmation unlocks review queue.
- FR-PAY-03: Payment receipt + history per customer.
- FR-PAY-04: No refund logic in MVP, but record payment status.

### Module 5: Reviewer Pages
- FR-REV-01: View assigned queue, filter by status.
- FR-REV-02: View full customer profile + documents (read-only download).
- FR-REV-03: Validate information checklist: Document verified / Missing / Mismatch.
- FR-REV-04: Do assessment: Enter scores per criteria, add comments.
- FR-REV-05: Click "Request AI Draft" -> AI generates draft report.
- FR-REV-06: Edit AI draft, finalize score, select Top 3 pathways.
- FR-REV-07: Approve & Release Report OR Send Back for more info.

### Module 6: Score Configuration (Business Owner Only)
- FR-SCORE-01: Create/Edit pathways: e.g., Canada Express Entry, UK Skilled Worker, Australia Subclass 189, Germany Job Seeker, UAE Business.
- FR-SCORE-02: Define criteria per pathway: Age, Education, Experience, Language, Funds, Adaptability.
- FR-SCORE-03: Define weightage (must total 100%), min/max score, eligibility threshold.
- FR-SCORE-04: Versioning: Changing config does NOT affect already released reports, only new assessments.
- FR-SCORE-05: Preview score calculation with sample profile.

### Module 7: Assessment Engine
- FR-ENG-01: Auto-calculate score from customer profile + active score config.
- FR-ENG-02: Rank all pathways by score.
- FR-ENG-03: Recommend Top 3 pathways with eligibility %, pros/cons, gap analysis.
- FR-ENG-04: Show score breakdown per criteria.

### Module 8: AI Agent (Optional but Recommended)
- FR-AI-01: Button "Generate Draft Assessment" on Reviewer page only.
- FR-AI-02: AI reads profile + documents metadata + scores, outputs: Summary, Strengths, Weaknesses, Pathway Justification, Risk Notes.
- FR-AI-03: AI output is always labeled "DRAFT - Needs Human Review".
- FR-AI-04: Reviewer must edit/approve before release. AI cannot set final score alone.
- FR-AI-05: Use permitted research only - no hallucinated visa law. Provide sources/last-updated date.

### Module 9: Reports & Notifications
- FR-REP-01: Generate PDF report: Score, Top 3 pathways, Next Steps, Disclaimer.
- FR-REP-02: Email notifications on: Payment Confirmed, Under Review, More Info Needed, Report Released.
- FR-REP-03: Audit log for every status change.

---

## 4. NON-FUNCTIONAL REQUIREMENTS
- NFR-01: Responsive web, mobile-friendly.
- NFR-02: Role-based access on BOTH frontend + backend (never frontend only).
- NFR-03: File upload max 10MB, PDF/JPG/PNG only, virus scan placeholder.
- NFR-04: All passwords hashed, no plain text.
- NFR-05: Page load < 3s for dashboard.
- NFR-06: Audit logs immutable.

---

## 5. TECH STACK (Recommended for 4-5 Person Team)

**Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui
**Backend:** Next.js API Routes OR Node.js + Express
**DB:** PostgreSQL + Prisma ORM
**Auth:** NextAuth / Clerk OR JWT + bcrypt
**Storage:** S3 / Cloudinary / Supabase Storage for documents
**Payment (MVP):** Mock Payment Service (interface ready for Stripe)
**AI:** OpenAI / Muse API via server-side route (never expose key)
**PDF:** react-pdf / Puppeteer
**Testing:** Vitest + Playwright
**Deployment:** Vercel + Supabase / Neon

**Team Split (5 Persons):**
1. **Person 1 - Auth + Customer Module**
2. **Person 2 - Dashboard + Business Owner + Score Config**
3. **Person 3 - Reviewer + Assessment Engine**
4. **Person 4 - Payment + Documents + Reports/PDF**
5. **Person 5 - AI Agent + Testing + DevOps / Release**

If 4 persons: Merge Person 4 + 5.

---

## 6. DATABASE SCHEMA (Core)
User(id, name, email, password_hash, role, created_at)
Application(id, customer_id, status, pathway_target, created_at, updated_at)
Profile(id, application_id, age, education, experience_years, language_score, funds, family_size, preferences JSON)
Document(id, application_id, type, file_url, status: VERIFIED/MISSING/MISMATCH, uploaded_at)
Payment(id, application_id, amount, status, method, transaction_ref)
ScoreConfig(id, pathway_name, criteria JSON, weights JSON, threshold, version, is_active, created_by)
Assessment(id, application_id, reviewer_id, scores JSON, total_score, top_3 JSON, ai_draft TEXT, reviewer_notes, status)
Report(id, assessment_id, pdf_url, released_at, released_by)
AuditLog(id, user_id, action, entity, timestamp)javascript
---

## 7. ACCEPTANCE CRITERIA (For SRS Submission)

AC-01: User can signup/login with email+password and sees correct dashboard by role.
AC-02: Customer can create 2+ applications and upload documents.
AC-03: Application cannot go to UNDER_REVIEW without PAID status.
AC-04: Business Owner can create/edit score config and it reflects in new assessments only.
AC-05: Reviewer can view customer data, assign score, edit AI draft, and release report.
AC-06: Customer sees exactly Top 3 pathways in final released report.
AC-07: Customer cannot view another customer's application (test with 2 accounts).
AC-08: Reviewer cannot access Score Config page (403).
AC-09: AI draft is labeled DRAFT and requires reviewer approval.
AC-10: All major flows pass in `test-results.md`.

---

## 8. GIT WORKFLOW

- `main` = stable, protected
- `develop` = integration
- Feature branches: `feat/auth`, `feat/customer`, `feat/reviewer`, `feat/scoring`, `feat/ai`
- Every PR needs: 1 review, tests pass, no secrets in code.
- Commit format: `feat: add customer application form`, `fix: scoring total 100%`

## 9. HOW TO RUN (For Claude / New Dev)

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev10. WHAT CLAUDE SHOULD / SHOULD NOT DOALWAYS check role before showing data.NEVER auto-release report without reviewer.NEVER change score config logic without Business Owner permission check.NEVER expose API keys, .env, passwords.ALWAYS use Prisma transactions for Payment -> Status update.ALWAYS keep AI output