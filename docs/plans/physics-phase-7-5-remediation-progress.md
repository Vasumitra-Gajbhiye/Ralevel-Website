# Physics 9702 Phase 7.5 · audit remediation · progress

A resumable checklist for the corrections that answer the independent verification of Phase 7.5 (draft pull request [#72](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72), `codex/physics-75-independent-review` at a41bf93, report `docs/audits/physics-phase-7-5-independent-audit.md` on that branch). Evidence for each row is in the [remediation report](../audits/physics-phase-7-5-remediation-verification.md).

**Nothing here is a teacher's approval, a student result or the owner's decision.** No student has used the pilot. No one is cleared to be invited. Phase 8 is not started.

Last updated 22 December 2026, after a second independent review (see "Second review" below). **What is left needs a person:** the owner's decisions, a qualified Physics teacher's review, two real test accounts, a real phone, and real participants.

## Where this work lives

- Branch `fix/physics-7-5-audit-remediation`, cut from `feat/physics-7-5-7-beta-protocol` at 3fb4c7e (pull request #71, the tip of the stack #62 to #71). The refs were checked on 22 December 2026 and had not moved since the audit.
- One draft pull request, [#73](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/73), against `feat/physics-7-5-7-beta-protocol`. Since the second review, also [#74](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/74): the same commits under a new branch name, `integration/physics-7-5-corrected`, as a draft into `main`, so the repository's own checks run on the whole stack. Keep the two branches on the same commit: push to both. Not merged. The nine original branches and #72 are not changed, and none of #72's files is copied here.
- **If this session was interrupted:** read the tables below, then `git log --oneline 3fb4c7e..HEAD` and `git status`. Every row says what is left. The baseline before any change was: `pnpm lint` 0 errors and 25 warnings, `pnpm typecheck` clean, `pnpm test` website 1,673 passed and 435 skipped, database suite 2,108 of 2,108 in 139 files.
- Rehearsal database used for this work: `ralevel_pilot_remed75` on the local test service, made here and holding only synthetic records. The auditor's `ralevel_pilot_ind75` and every other database were left alone.

## Second review

A second independent review read 54dbdc5 and found two defects. Both reproduced here. The evidence for every row is in the [remediation report](../audits/physics-phase-7-5-remediation-verification.md#second-review-22-december-2026).

| # | Asked for | Status | Commits | What is left |
|---|---|---|---|---|
| 1 | A sent report can never lose its withdrawal to a receipt limit, storage, a lost answer, tabs or a failed write. The false "profile code" claim corrected | done | 7bcd9db, ca2dbb0, 71f1d47, 36bce89 | A receipt cannot survive the browser profile being deleted or cleared outside the site. Nothing ties a report to a person, so that report can only be deleted by reference or with all the others. Reports therefore stay off by default, and the student gate never counts a reports-on site as settled. Owner decides whether they are ever on (decision 5) |
| 2 | A stored budget checked whole before any paid work. Runs at once, repeats, retries, lapsed and unrecorded work | done, drafting still off | c19a0b9, aace157, 52601cc | One request can cost more than was set aside for it. All paid jobs together now have a limit for 24 hours (`day=` in the setting, else one job's limit). The site's count is not a limit at the provider: the owner sets that (decision 18). Never run against a real provider |
| 3a | Production analytics rewrites, made-up token, network closed | done | — | Delivery to a real project is unverified: needs the owner's token |
| 3b | Long-history benchmarks | done | c74515b | The count of which questions were seen looks at every answer the student has. Cheap only with a new index or a running summary, which changes the production database: owner's go-ahead (decision 19) |
| 3c | Warm cache across processes | measured, not fixed | — | A refresh reaches only the process that receives it. Production runs one. Needs a shared cache for page data before running more than one |
| 3d | Older pages and other subjects | done | — | 31 addresses read the same on this branch and `main` in production builds |
| 3e | The opened worked solution on a phone | done | f22c2ef, cdc75e5 | A real phone |
| 3f | Guest-only mode and the edge of accounts | done, and a defect found and fixed | 64240f5, 79ca4be | Anything signed in: needs the owner's test accounts |
| 3g | Staff review and publication controls | done | 018d403 | Staff pages in a browser while signed in |
| 4 | One cumulative draft pull request into `main` | done: #74, all four checks passed on every push | 8f89864 | Owner decides whether #74 or the stack is what lands. Nothing is merged, closed or marked ready |
| 5 | Final checks, both documents, a critical read | done | this commit | — |

### Found in this round, beyond what was asked

| Finding | Outcome |
|---|---|
| In a guest-only rehearsal, opening a staff address sent a guest to the sign-in service's own sign-in page, on its own address, which the closed sign-in pages do not cover | Fixed in 79ca4be. The site answers 403 itself, and a rehearsal points every sign-in at this site's own pages |
| The sign-in service's developer panel covered part of a phone screen and took taps | Hidden in a guest-only rehearsal only (64240f5) |
| The "310 px" of the first report was a panel loading above the answers after the scroll, not a fixed offset | Fixed in f22c2ef |
| The workflow's placeholder sign-in key makes a browser's every page request redirect to a made-up address | Not a defect in the site. It only means a production build cannot be opened in a browser with that key. Recorded as a blocker in the report |
| In production the layout loads Google Analytics whatever the analytics token is | The same on `main`. Not changed. For the owner's analytics decisions (1 to 3) |
| Two files in the stack ended with a blank line, which `git diff --check` reports against `main` | Removed in 8f89864 |

### The critical read of this round

A separate reviewer read this round's code at 8f89864. Seven findings, listed with their outcomes in the [report](../audits/physics-phase-7-5-remediation-verification.md#a-critical-read-of-this-rounds-own-changes). Five are fixed in aace157, 71f1d47 and cdc75e5, each with a test. The other two were fixed in a follow-up (52601cc, 36bce89), which also added a limit on paid drafting for 24 hours across all jobs.

### To run it all again

```
pnpm lint && pnpm typecheck && pnpm test
RUN_DB_TESTS=1 MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test pnpm --filter @ralevel/website exec vitest run
RUN_SCALE=1 RUN_DB_TESTS=1 MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test pnpm --filter @ralevel/website exec vitest run src/lib/course/practice/__tests__/record-scale.db.test.ts
pnpm pilot:seed --db ralevel_pilot_<label> --disposable --reset
pnpm pilot:dev --db ralevel_pilot_<label> --port <port>            # add --reports for the report checks
pnpm pilot:preflight --db ralevel_pilot_<label> --url http://localhost:<port>
pnpm pilot:preflight --db ralevel_pilot_<label> --url http://localhost:<port> --students --manifest <file>   # must exit 1
pnpm pilot:reports --db ralevel_pilot_<label>
```

## Workstreams

Status is one of: done, part (with what is left), human (cannot be done without a named person).

| # | Workstream | Findings | Status | What is left |
|---|---|---|---|---|
| 1 | Guest data and privacy | A03, A04, A05, A07 | done for the site. human for the policy | Owner: consent, guardian permission, retention, removal operator, whether reports are ever switched on (decisions 2, 5, 6, 15) |
| 2 | Publication and review | A02, A04, A10 | done for the site. human for the review | Owner names the teacher. Teacher reviews the exact versions in the version list |
| 3 | Revision safety | A01, A10 | done: detection and corrected advice. No way to retire one version was built | Teacher and owner: is finishing an old set under the old rule acceptable (teacher review, question 7) |
| 4 | Numerical and educational quality | A01, A02, A09, A18, A20 | part | Lesson text is not changed: there is no revision 3. A separate example for 2.1.5 and wording for 2.1.8 are drafted in the teacher pack as proposals only. Teacher signs the seven marking questions and both written rubrics |
| 5 | Measurement | A08 | done for the report. human for the study | Owner approves how codes are matched to consented sheets. Voluntary versus scheduled return is recorded by the observer, not the site |
| 6 | Discovery, usability, identity, recovery | A05–A07, A11–A13, A16, A19, A20 | part | Done: guest-only mode, results link, checks at 1440, 390 and 320 in Chromium. Not done: a real phone, native zoom, a screen reader, the signed-in A/B matrix, every paper filter and round trip |
| 7 | Reliability and cost | A14, A15, A17 | part | Done: text cache, unbudgeted and damaged budgets, runs at once, the dead cache script marked, history measured to 50,000 answers, refresh measured across two processes. Not done: a refresh that reaches every process, narrowing the broad refresh, an index or summary for long histories |
| 8 | Production regressions and documents | all | part | Done: errata in five documents, pilot-off check, a local production build, full suites. Not done here: analytics rewrites with dummy tokens. The repository's typecheck and image checks did not run on this pull request, because they run only for pull requests aimed at `main` |

## A01 to A20

"Outcome" is one of: **fixed** (a defect, corrected, with a test that failed before), **mitigated** (made safer, not closed), **confirmed pass** (the audit passed it and nothing here changes that), **unverified** (not checked here), **human** (cannot be closed without a person).

| ID | Audit's verdict | Reproduced here | Outcome | Evidence | Who acts next | Left to do |
|---|---|---|---|---|---|---|
| A01 | Improved, policy open | Yes: 5.000000004, 17.32050807, 17.32050809 and two more were marked right by the old rule | **fixed** (the false positives) and **human** (the policy) | `precision.test.ts`, `answer-table.test.ts`, `marking-contract.test.ts`. Commit f6f532a | Teacher | Sign the seven marking questions. Options are in the teacher pack |
| A02 | Open, blocks | Yes: the preflight reports 5 of 5 sections and 51 of 51 questions as drafts | **human** | `pilot:preflight --students` is blocked by exactly this, and can never pass on an account's approval alone | Owner, then teacher | Name the reviewer. Review the versions with the digest printed by `pilot:manifest` |
| A03 | Partial, blocks data sign-off | Yes: a synthetic note stayed in the database after browser removal reported "Ready" | **fixed** (the report) and **human** (Clerk disclosure, retention) | `reports.db.test.ts`, `report-policy.test.ts`, `browser.test.ts`, two-profile browser run. Commits 33a8acb, dfa6efd | Owner | Decisions 5 and 6. Clerk's development instance is still contacted by every page |
| A04 | Pass for internal rehearsal | Yes | **fixed**: runnable is now told apart from student-ready, and a lost approval is detectable | `student-gate.test.ts`, `pilot:manifest`, gate run. Commit 1e37279 | Owner | Keep the version list with the signed review |
| A05 | Open for accounts | By reading: the next person to sign in is offered the guest work | **mitigated**: a rehearsal is guest-only by default | `session.test.ts`, browser run (`/sign-in` answers 403). Commit dfa6efd | Owner | Two test accounts and the identity matrix (decision 13) before any account use. The offer itself is unchanged |
| A06 | Pass for pilot path | Not re-run in full | **confirmed pass**, by the preflight's own site checks | Preflight: course page, lesson, quick view, search | Observer | Unaided discovery with a real student |
| A07 | Improved | Yes | **mitigated**: with sign-in closed the guest note makes no sign-in offer | Browser run: no "Sign in" link on `/practice` | Owner | Ask participants where they think their work is kept (protocol) |
| A08 | Partial | Yes: staff counted as participants, `--through` not a cut-off, non-returners invisible, a suggestion dropped after a lapsed visit | **fixed** | `metrics.test.ts` (30), `track.test.ts` (35), command-line run. Commits 436088f, 35b8383, 2686dbe | Owner | Approve how codes are matched to sheets. A scheduled return is not voluntary retention |
| A09 | Pass in draft | Not re-run | **human** | None new | Teacher | Score unaided written work before steps are revealed |
| A10 | Partial | Yes: a self-approved point was labelled "reviewed", and the preflight could not see open reports | **fixed** | `coverage.test.ts`, `review-controls.test.tsx`, `checks.test.ts`, a preflight run that showed two open reports. Commits 465fc8b, 1e37279 | Teacher | None for engineering |
| A11 | Pass at 320 | Results page only | **confirmed pass** for what was checked | No sideways scroll at 1440, 390 and 320 on the results page | Observer | Native magnification, keyboard and screen reader |
| A12 | Pass with visual debt | Yes: the first solution was below two panels and a closed row | **mitigated** | "See the worked solution first" opens it and moves focus there. Browser run and screenshots | Observer | Watch whether students use it. The panels themselves are unchanged |
| A13 | Pass in logic | Not re-run | **unverified** here | Existing tests | Observer | An exhausted reserve on a real phone |
| A14 | Substantial improvement | The eviction race: yes, deterministically | **fixed** (the race). **unverified** (history growth at scale) | `body-cache.test.ts` (6), `live.db.test.ts`. Commit 95d02fc | Engineering, later | Benchmarks of long answer histories. No index was added |
| A15 | Partial | By reading | **mitigated**: the dead script now says it does nothing | `scripts/invalidate-cache.ts`. Commit 893b711 | Owner | Decision 17. The staff refresh still drops the shared curriculum tag, so other subjects' pages are read again |
| A16 | Pass | Not re-run | **confirmed pass** | None new | Nobody | None |
| A17 | Partial, dormant | Yes: a job with no budget was never "spent" | **fixed** (unbudgeted jobs). **human** (turning it on) | `budget.test.ts`, `drafts.db.test.ts`. Commit 893b711 | Owner | Keep off. A limit set at the provider is the only hard one |
| A18 | Pass in draft | Not re-run | **human** | Proposed wording in the teacher pack | Teacher | Timing language and which slope is fitted |
| A19 | Improved | Not re-run | **unverified** here | None new | Engineering, later | The exact section after every round trip, and every paper filter |
| A20 | Pass in Chromium, phone open | Partly: a number of 11 figures is refused before marking, in the browser | **confirmed pass** in Chromium. **human** for a phone | Browser run | Observer | Native decimal keyboard, minus, paste, blur and reload on a phone |

## The 20 decisions

None is made here. The recommendation and who decides are in the [remediation report](../audits/physics-phase-7-5-remediation-verification.md#the-20-decisions). What this work changed for each:

| # | Decision | Changed by this work? |
|---|---|---|
| 1 | Production sends names and email to analytics | No |
| 2 | No analytics consent control | No. A rehearsal still reports nothing |
| 3 | Provider's replay and capture settings | No |
| 4 | A participant's phone | No |
| 5 | Consent, removal, retention | Yes: removal steps corrected, a draft checklist and draft participant wording written. Still the owner's |
| 6 | Clerk receives a request from every page | Partly: sign-in pages are closed in a rehearsal. The request still happens |
| 7 | Marking policy | Yes: false positives fixed and options written out. Still the teacher's |
| 8 | Revision 1 | Yes: the recommendation to "withdraw revision 1" is withdrawn. Detection added |
| 9 | Who may review | Yes: the site now says its counts are of accounts, not of a teacher. Still the owner's |
| 10 | Shared worked example | Yes: a separate example is drafted as a proposal. Still the teacher's |
| 11 | Which revision to sign | Yes: `pilot:manifest` names the exact versions |
| 12 | The offer after signing in | Partly: it cannot be met in a guest-only rehearsal. Unchanged otherwise |
| 13 | Two test accounts | No |
| 14 | Richer events in production | No. The production allow-list is unchanged and tested |
| 15 | The session record | Yes: counting needs the consented codes |
| 16 | Time-in-use numbers | No |
| 17 | Older lesson addresses | Partly: the script is marked as not working |
| 18 | Paid drafting | Yes: unbudgeted jobs are closed. Still off |
| 19 | Saved-answer index | No |
| 20 | The protocol | Yes: corrections added. The gates are unchanged and still proposals |

## Additional findings

Found while doing this work, beyond the audit's list.

| Finding | Outcome |
|---|---|
| The rehearsal's own synthetic students typed worked-out answers in full (−4.620000000000001), which the corrected marker refuses. The preflight caught it: "Synthetic student B" failed | Fixed in bb99ea7. The seed's digest is now f7966fa249d5fb60, not 157ed5f79fd19ddf, because the stored answer text differs. Marks and counts are the same (9 answers, 4 follow-ups) |
| An older test typed a 12-figure number and expected it marked | Updated: ten figures is marked, eleven is refused |
| When the text store restarted, everything was read again | No longer: the request's own text is kept (`live.db.test.ts`) |
| A version list saved with `pnpm … > file` had the package manager's lines in front and was refused | The comparison now reads past them. `pnpm --silent` avoids them |
| The development server writes `apps/website/.gitignore` and `apps/website/.clerk/` (Clerk's keyless mode) | Left untracked and uncommitted. The owner may want to commit the ignore line: `.clerk/` can hold keys |
| The header still offered "Sign in" in a guest-only rehearsal, leading to the closed page | Hidden in that mode only |

## Not done, and why

- **No lesson text was changed.** A third revision of a section would be new unreviewed teaching, written by the same process the audit questioned. The drafts are in the teacher pack for the teacher to accept or reject first.
- **No way to retire one version was built.** Nothing needs it while no student has an old set, and it would be a new staff power over what counts. It is question 7 for the teacher.
- **The import offer is unchanged.** It asks before moving anything, which is the designed behaviour. Whether a second safeguard is wanted is the owner's (decision 12).
- **No signed-in browser run.** That needs the owner's test accounts. Nothing here mocks the sign-in service or claims to show how it behaves.
- **No phone, tablet, screen reader or native zoom.**
- **No Windows typecheck or container build.** Those run only for pull requests aimed at `main`. A production build was run locally instead, with the pilot off.
- **No larger benchmarks, no index, no schema change.** *(Second review: benchmarks were then run. Still no index or schema change. One small collection was added for withdrawal marks, made only when a report is withdrawn in a rehearsal started with `--reports`.)*
