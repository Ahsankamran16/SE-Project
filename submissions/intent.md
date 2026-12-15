# Intent

**Owner:** Ahsan (Product Owner) | **Status:** Draft

## Problem
People who want to relocate abroad cannot easily tell which migration pathways fit their profile. Doing this research is
slow, and unverified advice is risky.

## Intent
Provide a paid assessment service. A customer submits profile information and supporting evidence. The system validates
the data, consults permitted research sources, calculates pathway scores, and prepares pathway options with the
**3 best places for relocation**. An authorized assessor reviews the result **before the report is released**.

## Users (fixed roles)
- **Customer**: pays for an assessment, submits profile and documents, may submit multiple applications, views own applications and released reports.
- **Reviewer / Assessment Person**: views customer data, performs the assessment, provides a score, approves the report for release.
- **Business Owner**: configures the scoring model; sees dashboard of assessments done and in process.

## Goals
1. Login/Signup with email and password and role-based access.
2. Role-specific dashboards.
3. Customer submit/view pages, reviewer assessment and score pages, owner score configuration page.
4. Payment confirmation, document management, information validation, score calculation, pathway options (top 3).
5. Human review gate before any report is released.
6. Optional: AI agent drafts an assessment report for the reviewer on request.

## Out of scope
- Filing the actual immigration application.
- Real payment processing (payment is simulated/test-mode unless the team decides otherwise).

## Success criteria
- All three roles can complete their full flow end to end in a demo.
- No report is visible to a customer until a reviewer approves it.
- Deliverables complete: SRS (BRD, FRD, acceptance criteria) and the 6 repo artifacts.

## Constraints
- Team of 5, 6 working hours total.
- Submission via GitHub repo: https://github.com/huthaifah303/SE-Project
