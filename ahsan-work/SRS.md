---
title: "SRS: Relocation Pathway Assessment Platform"
---

# 1. Business requirements (BRD)
| ID | Requirement |
|---|---|
| BR1 | Sell a paid relocation assessment that recommends 3 places |
| BR2 | An authorised assessor reviews every result before release |
| BR3 | The Business Owner controls scoring and sees workload and revenue |
| BR4 | Cover selected pathways only; no application filing |

Stakeholders and roles: Customer, Business Owner, Reviewer. Assumptions: USD 49 test fee; destination data is illustrative.

# 2. Functional requirements (FRD) and acceptance criteria
| ID | BR | Requirement | Acceptance criteria | Test |
|---|---|---|---|---|
| FR1 | BR1 | Email and password signup/login | Valid signup returns a session; wrong password is rejected | TC01 |
| FR2 | BR3 | Fixed roles | Wrong role gets 403; anonymous gets 401; signup creates customers only | TC02 |
| FR3 | BR1 | Multiple applications with validated profile | Two can be created; negative savings is rejected | TC03 |
| FR4 | BR1 | Test payment and evidence documents | Submission needs payment and 1 to 5 PDF/PNG/JPG files, max 2 MB | TC04 |
| FR5 | BR3 | Score configuration | Only owner can save weights 0 to 100, not all zero | TC05 |
| FR6 | BR1 | Score and rank top 3 | 3 results, eligible first; hidden from customer until approval | TC06 |
| FR7 | BR2 | Data isolation | A customer cannot act on another's application | TC07 |
| FR8 | BR2 | Draft on request (optional AI) | Reviewer gets an AI draft, or a template without an API key | TC08 |
| FR9 | BR2 | Review, score, approve or return | Notes required; score 0 to 100; report visible only after approval | TC09 |
| FR10 | BR3 | Role dashboards | Owner sees total, done, in process; customer and reviewer see counts | TC10 |
| FR11 | BR2 | Research links and pathway steps | Each option shows an official source and steps | TC09 |
| FR12 | BR2 | Status history | Each status change is recorded | TC09 |
| FR13 | BR1 | Customer chooses a destination after approval | Only the owning customer can pick one of the 3 options | TC11 |
| FR14 | BR3 | Owner records dated research notes | Owner only; note and date required; shown on new submissions | TC12 |
| FR15 | BR2 | Mock checkout, login limit, 8-hour sessions | Test cards only, receipt issued; 6th failed login is blocked | TC04, TC13 |

# 3. User stories
- As a customer, I submit my profile and evidence so that I receive 3 recommendations.
- As a reviewer, I inspect, score and approve or return an application so that only checked results are released.
- As a business owner, I set weights and view totals so that I can run the service.

# 4. Non-functional requirements
Salted scrypt password hashes, server-side authorisation, escaped output, mobile-friendly pages.
