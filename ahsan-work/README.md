# Ahsan's work (copied from WayPoint)

Source: `Ahsankamranworking/` (clone of https://github.com/Ahsankamran16/WayPoint, branch main).
Everything here is a **copy**. Nothing was moved or deleted in the source folder, and no existing project file was overwritten.

Ahsan's area in our plan ([tasks.md](../tasks.md)): intent, BRD, domain content, owner pages, SRS, release checklist.

| Task | What | File here | Notes |
|------|------|-----------|-------|
| T-A1 | Intent | [intent.md](intent.md) | Short version. Our fuller one is [../intent.md](../intent.md) |
| T-A1, T-A6 | BRD + FRD + acceptance criteria (SRS) | [SRS.md](SRS.md), [SRS.docx](SRS.docx) | BR1-BR4, FR1-FR15, user stories, NFRs. Our skeleton is [../docs/SRS.md](../docs/SRS.md) |
| T-A2 | Destinations, factors, default weights, official links and steps | [content/destinations-and-research.js](content/destinations-and-research.js) | Lines from his server.js plus a `DEFAULT_WEIGHTS` constant. Illustrative data |
| T-A3 | Score configuration page | [owner-pages/owner-dashboard-and-score-config.js](owner-pages/owner-dashboard-and-score-config.js) | His plain-JS version, including the research-notes form |
| T-A4 | Owner dashboard | same file | Tiles: total, done, in review, waiting on customer, test revenue |
| T-A7 | Release checklist | [release-checklist.md](release-checklist.md) | His open items: browser walkthrough, PO acceptance, push and tag |

## Not copied (belongs to other owners)
specs.md, design.md, tasks.md and test-results.md in his app are team-level files covering Alhassan's, Huthaifah's and Abdur's areas. His customer, reviewer, login and API code are also not copied.

## Differences to resolve before merging his ideas into our app
- **Scoring model:** his uses 5 factors (cost, jobs, language, safety, visa) over 6 destinations. Ours uses 6 criteria (age, education, experience, language, funds, occupation) over 8 pathways.
- **Extra owner features in his app** that ours does not have yet: dated research notes per destination (FR14) and "customer chooses a destination" (FR13).
- **Fee:** his SRS assumes a USD 49 test fee. Ours is 99.00 USD (`ASSESSMENT_FEE_CENTS=9900`).
- **Statuses:** his are DRAFT, PAID, SUBMITTED, APPROVED, RETURNED. Ours are draft, paid, submitted, in_review, released, rejected.
