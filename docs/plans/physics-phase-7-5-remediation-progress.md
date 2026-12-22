# Physics 9702 Phase 7.5 · audit remediation · progress

A resumable checklist for the corrections that answer the independent verification of Phase 7.5 (draft pull request #72, `codex/physics-75-independent-review` at a41bf93, report `docs/audits/physics-phase-7-5-independent-audit.md` on that branch). Evidence for each row is in the [remediation verification report](../audits/physics-phase-7-5-remediation-verification.md).

**Nothing here is a teacher's approval, a student result or the owner's decision.** No student has used the pilot. No one is cleared to be invited. Phase 8 is not started.

## Where this work lives

- Branch `fix/physics-7-5-audit-remediation`, cut from `feat/physics-7-5-7-beta-protocol` at 3fb4c7e (pull request #71, the tip of the stack #62 to #71). The refs were checked on 22 December 2026 and had not moved since the audit.
- One draft pull request, against `feat/physics-7-5-7-beta-protocol`. Not merged. The nine original branches and #72 are not changed.
- **If this session was interrupted:** read the tables below, then `git log --oneline 3fb4c7e..HEAD` and `git status`. Carry on from the first row not marked done. The baseline before any change was: `pnpm lint` 0 errors, `pnpm typecheck` clean, `pnpm test` website 1,673 passed and 435 skipped, database suite 2,108 of 2,108 in 139 files.

## Workstreams

Status is one of: todo, doing, done, part (with what is left), human (cannot be done without a named person).

| # | Workstream | Findings | Status | Next step |
|---|---|---|---|---|
| 1 | Guest data and privacy | A03, A04, A05, A07 | todo | Reproduce the surviving report, then the report policy |
| 2 | Publication and review | A02, A04, A10 | todo | Shared readiness, QA check and student gate |
| 3 | Revision safety | A01, A10 | todo | Regression test for the first-code-revision fault |
| 4 | Numerical and educational quality | A01, A02, A09, A18, A20 | todo | Precision counterexamples first |
| 5 | Measurement | A08 | todo | Enrolment, `--through`, denominators |
| 6 | Discovery, usability, identity, recovery | A05–A07, A11–A13, A16, A19, A20 | todo | Results panel, guest-only mode |
| 7 | Reliability and cost | A14, A15, A17 | todo | Forced interleaving test of the body cache |
| 8 | Production regressions and documents | all | todo | Pilot-off checks, errata, verification report |

## A01 to A20

To be filled in as each is reproduced and corrected. "Owner" is who must act next.

| ID | Audit's verdict | Reproduced here | Outcome | Evidence | Owner | Left to do |
|---|---|---|---|---|---|---|
| A01 | Improved, policy open | | | | | |
| A02 | Open, blocks | | | | | |
| A03 | Partial, blocks data sign-off | | | | | |
| A04 | Pass for internal rehearsal | | | | | |
| A05 | Open for accounts | | | | | |
| A06 | Pass for pilot path | | | | | |
| A07 | Improved | | | | | |
| A08 | Partial | | | | | |
| A09 | Pass in draft | | | | | |
| A10 | Partial | | | | | |
| A11 | Pass at 320 | | | | | |
| A12 | Pass with visual debt | | | | | |
| A13 | Pass in logic | | | | | |
| A14 | Substantial improvement | | | | | |
| A15 | Partial | | | | | |
| A16 | Pass | | | | | |
| A17 | Partial, dormant | | | | | |
| A18 | Pass in draft | | | | | |
| A19 | Improved | | | | | |
| A20 | Pass in Chromium, phone open | | | | | |

## The 20 decisions

To be filled in. None is made here.

## Additional findings

To be filled in.
