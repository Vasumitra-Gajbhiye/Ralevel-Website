# Physics 9702 · Phase 7.5 audit remediation · verification

**22 December 2026 · Hold student invitations.** The engineering defects the independent verification found are corrected on one branch and tested. No teacher has reviewed anything, no student has used it, and no decision that belongs to the owner has been made. Nothing is merged or deployed. Phase 8 is not started.

This report answers the independent verification of Phase 7.5 (draft pull request [#72](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72), report `docs/audits/physics-phase-7-5-independent-audit.md` on that branch). That report and its screenshots are unchanged and none of its files is copied here. The resumable checklist is [the remediation tracker](../plans/physics-phase-7-5-remediation-progress.md).

## What to read first

- **Fixed and tested:** a guest's report no longer outlives "Remove this browser's study data"; a rehearsal is guest-only and stores no report unless asked; the internal check and the student gate are separate commands; "reviewed" no longer includes a writer's own approval; the marker no longer accepts 5.000000004 for 5; the beta report counts only listed participants, up to a real last day, and shows who never came back; a drafting job with no budget takes no work; the text cache cannot lose a request's own text.
- **Not fixed, on purpose:** lesson text, the offer to move guest work into an account, a way to retire one version, and anything in production.
- **Blocked on people:** every one of the 51 questions and five sections is still an unreviewed draft. The student gate says so and cannot be made to pass by this work.

## Scope

- Base: `feat/physics-7-5-7-beta-protocol` at [3fb4c7e](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/commit/3fb4c7eab7612cd5aaf8f3ccd983f2745fea26c0) (pull request #71). `main` was b8d2f38 and #72 was a41bf93 when this work started. None of those moved during it.
- Branch `fix/physics-7-5-audit-remediation`, 71 files changed against the base (about +2,600 and −200 lines with these two documents and ten screenshots).
- Local only: Node, a local memory database on port 27028 with its own databases (`ralevel_test` for the test suite, `ralevel_pilot_remed75` for the rehearsal), headless Chromium. No production or shared database, no migration, no deployment, no paid request, no message to anyone, no real account. The other session's server and the databases `ralevel_pilot_ind75`, `ralevel_pilot`, `ralevel_pilot_second` and `ralevel_audit7` were not touched.

## Commits

| Commit | What it does | Answers |
|---|---|---|
| 8969b84 | Starts the checklist | — |
| 465fc8b | A point approved only by its own writer is "approved", never "reviewed". Counts say they are of accounts, not of a teacher | A10, decision 9 |
| 33a8acb | A rehearsal stores no report unless started with `--reports`. With it, a report keeps a receipt in the browser, and the site says whether it is gone | A03 |
| 1e37279 | `pilot:preflight --students` is a separate gate that can never pass on software alone. The preflight sees open reports. `pilot:manifest` lists the exact served versions | A02, A04, A10, decision 11 |
| dfa6efd | "Remove this browser's study data" withdraws that browser's reports first and keeps everything if it cannot. A rehearsal is guest-only: `/sign-in` and `/sign-up` answer 403 | A03, A05, A07, decision 12 |
| f6f532a | The marking allowance covers only binary rounding (1 part in 10¹²). More than ten typed figures is refused before marking. Every one of the 22 numerical answers and 29 keys is worked again by hand in a test. A capital-letter unit gets a note | A01 |
| 85e4e8d | The rehearsal check names answers marked against a replaced version | A01, decision 8 |
| 436088f | The beta report counts only the listed participant codes, stops at its last day, and shows ideas that were due and never seen again | A08, decision 15 |
| 35b8383 | A suggestion shown again after a lapsed visit is recorded for the new visit | A08 |
| 95d02fc | A request builds only from its own copy of served text | A14 |
| 893b711 | A drafting job with no budget on record takes no work. The old cache script says it does nothing and exits 1 | A17, A15 |
| 2686dbe | `pilot:report` needs `--participants`, and a real date for `--through`. Results link straight to the first worked solution | A08, A12 |
| bb99ea7 | The rehearsal's synthetic students type numbers to ten figures | found here |
| 1d2f440 | Dated corrections in the rehearsal guide, teacher pack, protocol, tracker and first verification report. The header's "Sign in" is hidden in a guest-only rehearsal | all |

## Before and after

Each row was reproduced on the base before the fix, and has a test that fails without it.

| Defect | Before | After |
|---|---|---|
| A guest's report survives browser removal | Sent a synthetic note, removed the browser's data, the check said "Ready", the database still held 1 ([before](remediation75/before-removed-390.jpg)) | In the default rehearsal nothing is stored: the dialog has no text box ([off](remediation75/after-report-off-390.jpg)) and a direct request answers 403. With `--reports`, removal withdraws first: offline it keeps everything and says so ([failed](remediation75/after-removal-failed-390.jpg)), on retry the server confirms the report is gone ([removed](remediation75/after-removed-390.jpg)). Read back from the database: profile A's report gone, profile B's still there |
| Near-miss numbers marked right | 5.000000004, 1.009637554, 17.32050807, 17.32050809 and 15.02562789 all marked right. Eight new tests fail on the old rule | All wrong now. 5, 5.0, 5e0, 17.3, 17.32, 1.01 and 1.010 are still right. Eleven figures is refused with a message and no attempt is used ([message](remediation75/after-ten-figures-390.jpg)) |
| Check passes with open reports | The database-only preflight passed with a report open | It reports the open reports, and `--students` is blocked by them |
| "Reviewed" by its own writer | The staff page labelled a self-approved point "reviewed" | "Approved" only. The same function decides for the staff page and the gate |
| QA browser counted as a participant | Any browser with a code and no moved clock was a participant | Only codes named with `--participants`. Others are counted as left out, by number |
| `--through` not a cut-off | An answer on 29 December counted in a report "through" 23 December | Left out, and counted as after the window. `--through 2026-02-30` is refused |
| Non-returners invisible | An idea missed and never seen again did not appear | Reported as "never came back", separately |
| Suggestion dropped after a lapsed visit | Two new tests fail on the old code | Recorded once per visit |
| Text cache race | A forced interleaving returned `[undefined, undefined, "text of c"]` | The request's own copy is used. Six tests |
| Unbudgeted drafting job | `isSpent(undefined)` was false, so the job could run unmetered | The job is closed before any request |
| First solution hard to find | Below two panels and a closed row | One button opens it and moves focus there ([390](remediation75/after-results-390.jpg), [open](remediation75/after-solution-open-390.jpg), [1440](remediation75/after-results-1440.jpg), [320](remediation75/after-results-320.jpg)) |

The [rehearsal check in the default mode](remediation75/after-check-default-390.jpg) shows the new rows. That capture predates the last commit, so it still shows "Sign in" in the header: the link is now hidden in a guest-only rehearsal, and the page it led to already answered 403.

## Checks run

All at 1d2f440, the last commit that changes code, unless a row says otherwise.

| Check | Before any change | After |
|---|---|---|
| `pnpm lint` | 0 errors, 25 warnings | 0 errors, 25 warnings |
| `pnpm typecheck` | clean | clean |
| `pnpm test` (website) | 1,673 passed, 435 skipped | 1,799 passed, 440 skipped |
| Database suite: `RUN_DB_TESTS=1 MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test pnpm --filter @ralevel/website exec vitest run` | 139 files, 2,108 of 2,108 | 144 files, 2,239 of 2,239, 46 s |

Do not add the two test runs together: the database suite includes the first.

| Rehearsal check | Result |
|---|---|
| `pnpm pilot:seed --db ralevel_pilot_remed75 --disposable --reset`, twice | Same digest both times: f7966fa249d5fb60. Nine answers, four follow-ups, two synthetic students |
| `pnpm pilot:manifest` | 56 items (5 sections, 51 questions), digest 36e9472c92a91a3a, the same before and after reseeding |
| `pnpm pilot:dev` then `pnpm pilot:preflight --url` | Nothing failed. 28 passed with 6 notes in `--reports` mode |
| `pnpm pilot:preflight --students --manifest <file>` | Exit 1, as it should. Blocked by: 5 of 5 sections unreviewed, 51 of 51 questions unreviewed, 0 of 9 points ready, open reports. Version list matches. Human rows listed as pending |
| Chromium, default mode, 390, 1440 and 320 wide | 16 of 17. Sign-in and sign-up 403, report request 403, no text box, no "Sign in" link on practice, eleven figures refused, results link works, no sideways scroll, no analytics request, no page error. The one miss was my own threshold: the opened solution sat 310 px from the top, not under 300 |
| Chromium, `--reports` mode, two synthetic profiles | 12 of 12, with a read-back from the database |
| Pilot switched off: `next dev` with no pilot variable, then `pilot:preflight --expect-off` | 3 of 3. The lesson is the older notes, `/practice` leads to the older page, the rehearsal route and `/practice/rehearsal-check` are 404, and the report route is 404 |
| Production build: `next build` with no pilot variable and the placeholder values the workflow uses, at ab2bb88, then `next start` on this computer | Built. `/`, `/resources`, `/sign-in` and `/sign-up` answer 200, `/practice/rehearsal-check` is 404, a report sent to `/api/learn/reports` is 404 |
| `pilot:report` on a synthetic record | Refuses without `--participants`, refuses an impossible date, prints the cut-off and left-out counts |
| `scripts/invalidate-cache.ts` | Prints that nothing was invalidated and exits 1 |

## Not run, and what that leaves open

- **The repository's own checks on this pull request.** Typecheck (Linux and Windows) and the website image build run only for pull requests aimed at `main`. This one is aimed at #71's branch, so only the secret scan ran on it. The local runs above stand in. The Windows typecheck and the container build have not run on this code and will when it is aimed at `main`.
- **The production build under a real token arrangement.** It was built and started with the workflow's placeholder values only.
- **Analytics rewrites with a token set.** Untested here, as in the audit (#62's row).
- **Signed-in flows, the two-account matrix, staff pages in a browser.** No accounts were used. Nothing here shows how Clerk behaves.
- **A real phone, native zoom, a screen reader.** The checks were Chromium at three widths.
- **Benchmarks of long answer histories and cache freshness across two processes.**
- **The whole audit journey again.** Only the paths changed here were re-run in a browser. A06, A09, A11, A13, A16, A18 and A19 rest on the audit's own observations and the existing tests.

## A01 to A20

Fixed means a defect was corrected with a test that failed before. Scores are in the last section.

| ID | Outcome | What changed, or why not |
|---|---|---|
| A01 | **Fixed** (near-miss false positives, capital units noted). **Human** (policy) | Teacher signs seven marking questions. A one-figure answer where two are expected is still marked wrong without a warning: that is one of the seven |
| A02 | **Human** | Nothing reviewed. The gate blocks on it |
| A03 | **Fixed** (report outlives removal). **Human** (Clerk, retention) | Every page still contacts Clerk's development service, and its "Configure your application" panel shows on screen. Owner decides (decision 6) |
| A04 | **Fixed** | Runnable and student-ready are separate commands. A reset loses approvals, so the version list must be kept with the signed review |
| A05 | **Mitigated** | Guest-only rehearsal. The import offer is unchanged and untested with real accounts |
| A06 | **Confirmed pass**, not re-run | — |
| A07 | **Mitigated** | No sign-in offer in a guest-only rehearsal |
| A08 | **Fixed** (four defects) | Matching codes to consent sheets is a manual step the owner must approve |
| A09 | **Human** | Teacher scores unaided written work |
| A10 | **Fixed** | One function, one meaning, both views |
| A11 | **Confirmed pass** for the results page only | — |
| A12 | **Mitigated** | A link, not a new layout |
| A13 | **Unverified** here | — |
| A14 | **Fixed** (race). **Unverified** (scale) | — |
| A15 | **Mitigated** | The staff refresh still clears the shared curriculum tag |
| A16 | **Confirmed pass**, not re-run | — |
| A17 | **Fixed** (unbudgeted job). **Human** (enabling) | Concurrent jobs near a limit can still overshoot by one step each. Keep off |
| A18 | **Human** | Proposed wording in the teacher pack |
| A19 | **Unverified** here | — |
| A20 | **Confirmed pass** in Chromium. **Human** for a phone | — |

**Independently disproved:** nothing. Every audit finding that was tested here reproduced.

## The 20 decisions

None is made by this work. "Blocks" is for: a supervised **guest** trial on the host computer, a **phone** wave, **account** use, and **production**.

| # | Decision | Who decides | Recommendation | Guest | Phone | Account | Production |
|---|---|---|---|---|---|---|---|
| 1 | Production sends names and email to analytics | Owner | Plan a move to an opaque ID, separately | No | No | No | Yes, before any participant reporting |
| 2 | No analytics consent control | Owner | Keep analytics off in the trial. Get written permission for the local study and the optional download | Yes (the policy) | Yes | Yes | Yes |
| 3 | Provider's replay and capture settings | Owner, with provider access | Inspect, record, switch off what is not needed | No | No | No | Yes |
| 4 | How a phone connects | Owner and engineering | A supervised device on an isolated network. Never expose the development server | No | Yes | No | No |
| 5 | Consent, removal, retention | Owner | Approve the draft removal checklist in the rehearsal guide, name the operator, set dates. Run the removal drill once | **Yes** | Yes | Yes | Yes |
| 6 | Clerk is contacted by every page | Owner | Disclose it in the participant sheet, or isolate sign-in before any trial | **Yes** | Yes | Yes | No |
| 7 | What counts as a right number | Teacher | Sign the seven questions in the teacher pack against the table of 22 | **Yes** | Yes | Yes | Yes |
| 8 | Old sets keep revision 1 | Teacher and owner | Fresh profiles only. Do not hide anything: there is no way to withdraw only revision 1. The check now names such answers | No, with fresh profiles | No | Yes | Yes |
| 9 | Who may review | Owner | Name one qualified Physics teacher who did not write the content. Record the version list they signed | **Yes** | Yes | Yes | Yes |
| 10 | Two objectives share an example | Teacher | Accept the separate 2.1.5 example drafted in the pack, or justify the shared one | **Yes** | Yes | Yes | Yes |
| 11 | Which version to sign | Teacher | The versions printed by `pilot:manifest`, digest 36e9472c92a91a3a | **Yes** | Yes | Yes | Yes |
| 12 | Who owns guest work after sign-in | Owner | Keep the rehearsal guest-only. Test both answers with two accounts before any account use | No | No | **Yes** | Yes |
| 13 | Two development accounts | Owner | Sign in yourself while engineering observes | No | No | **Yes** | Yes |
| 14 | Richer events in production | Owner | No. Keep the allow-list | No | No | No | No |
| 15 | The session record | Owner and each participant | Optional. Match codes to sheets by hand, keep files outside Git, delete on a date | **Yes** (the rules) | Yes | Yes | No |
| 16 | Time-in-use numbers | Engineering | Leave as is. Supporting evidence only | No | No | No | No |
| 17 | Older lesson addresses can be a day stale | Engineering, owner informed | Accept for now. The script is marked as not working | No | No | No | No |
| 18 | Paid drafting | Owner | Off. A limit at the provider first | No | No | No | No, while off |
| 19 | Saved-answer index | Engineering | Defer until measured at scale | No | No | No | No |
| 20 | The protocol, scoring and thresholds | Owner and teacher | Two staff dry runs, teacher signs both rubrics, then freeze the gates | **Yes** | Yes | Yes | No |

## Stores, and how each is removed

What a guest session can leave behind in a rehearsal after this work.

| Store | What is in it | Default rehearsal | Removed by |
|---|---|---|---|
| The browser profile | Answers, reading place, notebook, session record, profile code, report receipts | Yes | "Remove this browser's study data" on the rehearsal check, or deleting the profile |
| Rehearsal database, reports | The free text of a report | **No** (only with `--reports`) | Withdraw on the receipt, or the removal button, which withdraws first and confirms |
| Rehearsal database, study records | Nothing for a guest | No | — |
| A downloaded session record | Event names, question IDs, right or wrong, times. No name, email or typed answer | Only if the observer downloads it | Deleting the file. Kept outside Git |
| Clerk's development service | The page address and the browser's network details | Yes | Not removable here. Disclose (decision 6) |
| Paper sheets, codes list | Whatever the observer writes | Outside the site | The owner's retention rule |

A whole-database reset is not a way to remove one person: it also removes every approval and every other participant's reports.

## Pull request by pull request

No original branch was changed. This is advice for the owner.

| Pull request | Audit's advice | After this work |
|---|---|---|
| #62 isolation | Hold the guide | The guide is corrected, on this branch. Still hold alone: land with this branch. The analytics rewrite with a token is still unproven |
| #63 marking | Hold standalone | Unchanged. It carries the hide defect until #70, and the marking fixes are here. Do not use it in a rehearsal alone |
| #65 controls | Hold | The label and the shared readiness check are here. Land with this branch |
| #66 content | Yes, as drafts | Unchanged. Still drafts. The teacher inventory is corrected here |
| #67 discovery | Yes, behind the switch | Unchanged |
| #68 continuity | Yes, guest scope | Unchanged. The guest-only mode is here |
| #69 metrics | Hold for decisions | The four counting defects are fixed here. Do not report from #69 alone |
| #70 reads, budgets | Conditional yes, paid work off | The race and the unbudgeted job are fixed here. Broad refresh unchanged |
| #71 protocol | Hold as instructions | Corrected here. Still needs the owner's and teacher's signatures |
| #72 audit | — | Unchanged. Merge or keep as a record, as the owner prefers. Its paths do not collide with this branch |

## How to integrate later

Not done here. No branch was restacked, rebased or retargeted.

- **Earliest unsafe revision.** #63 (04d7dcf): hiding revision 1 can leave revision 2 served, until #70. The other defects enter at #62 (guide says guests leave nothing), #65 (label), #69 (counts) and #70 (race, unbudgeted job).
- **In production with the switch off**, the routes involved are closed: with no pilot variable the report route, the rehearsal check and the pilot lesson are 404 on this branch. That was checked on the final head only (development server and production build), not on each intermediate head. Drafting is off by default at every head.
- **Recommended: land the stack and this branch together.** Merge #62 to #71 in order, then this branch, in one sitting, and treat no intermediate head as something to rehearse on. This keeps every reviewed commit as it was.
- **If each head must stand alone,** these are the commits to carry back, and they do not apply cleanly because later pull requests touch the same files: 465fc8b and the coverage part of 1e37279 to #65; f6f532a to #63 (with bb99ea7 to #62, since the seed depends on it); 33a8acb and dfa6efd across #62 and #68; 436088f, 35b8383 and 2686dbe to #69; 95d02fc and 893b711 to #70; the documents to #71. After each, run lint, typecheck, both test runs and `pilot:preflight` on that head. That is nine rebuilt branches for no gain in production safety, so it is not recommended.
- **Either way,** before a rehearsal on the merged result: a fresh database, seed twice, `pilot:manifest` (expect 36e9472c92a91a3a unless content changed), `pilot:preflight`, then `--students`, and the pilot-off check.

## Risks that remain

1. **Nothing is reviewed.** The largest risk is unchanged and is not an engineering one.
2. **Clerk's development panel and request** appear in every rehearsal page.
3. **Fixture digest changed** (157ed5f79fd19ddf to f7966fa249d5fb60) without a new fixture version number. Anyone comparing with the audit's digest will see a difference: the synthetic answers are now typed to ten figures. Marks and counts are the same.
4. **Ten figures is a new limit.** A student pasting a calculator's full display of more than ten figures is asked to round, and loses no attempt. The teacher should confirm this (marking question 3).
5. **The import offer** is as it was. Guest-only mode avoids it. It does not fix it.
6. **Reports in `--reports` mode** depend on the receipt in the browser. If the profile is deleted first, the report can only be removed by someone with database access, using the profile code written on the sheet.
7. **Overshoot** by concurrent paid jobs near a limit is not closed.
8. **One layout number.** The opened solution lands 310 px from the top at 390 wide: visible and focused, but under the sticky header by a small margin on shorter screens. Watch it in the dry run.

## Scores

Reassessed only where there is new evidence. These are judgments, as the audit's were, and are not the auditor's.

| Area | Audit | Now | Evidence |
|---|---:|---:|---|
| Assessment | 7 | 7 | Near-miss marks fixed and all answers re-derived, but the score was held by the unsigned policy, which is unchanged |
| Editorial controls | 7 | 8 | One readiness function for both views, a gate that cannot pass on software alone, a version list |
| Measurement | 6 | 7 | Explicit participants, a real cut-off, non-returners counted. Still no real data |
| Engineering and QA | 8 | 8 | A race and a cost hole closed. Scale and cache freshness still unmeasured |
| Everything else | — | unchanged | No new evidence |
| Overall | 7 | 7 | — |
| Beta readiness | 4 | 4 | Readiness is held by people, not code. The data-handling blocker is smaller, but consent, review and the dry runs are all still to do |

## Checklist for the owner, in order

1. Read this report and the draft pull request. Decide whether to land the stack and this branch together.
2. Name the reviewing teacher (decision 9) and send them the [teacher pack](physics-phase-7-5-teacher-review.md) with the version list from `pnpm --silent pilot:manifest --db <name>`.
3. Decide consent, guardian permission, retention dates and who carries out removals (decisions 2, 5, 15). A draft removal checklist and a draft of what a participant is told are in the [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md). Consent wording itself is not drafted.
4. Decide whether Clerk's contact and panel are acceptable in a guest trial (decision 6).
5. Decide whether reports are on in the trial. Off is the default and the recommendation.
6. Run the removal drill yourself once, in `--reports` mode, following the [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md).
7. Have two colleagues who did not build it run the protocol unaided, in clean profiles.
8. Only for account use: sign in with two test accounts while engineering observes (decisions 12, 13).
9. Only for a phone wave: a real phone, supervised (decision 4).
10. Leave paid drafting off (decision 18). Do not start Phase 8.

## Checklist for the teacher

1. Check the version list's digest against the one on the pack before starting.
2. Review the five sections and 51 questions at exactly those versions, including explanations and distractors.
3. Answer the seven marking questions against the table of 22 worked answers, including the ten-figure limit, one-figure answers, capital-letter units and the value of g.
4. Accept, change or reject the drafted separate example for 2.1.5 and the wording for 2.1.8.
5. Sign both written rubrics, and agree to score unaided written work before steps are revealed.
6. Say whether a student may finish an old set under the old version (question 7).
7. Record approval in the staff pages yourself. Nobody else may do it for you, and none has been recorded.
