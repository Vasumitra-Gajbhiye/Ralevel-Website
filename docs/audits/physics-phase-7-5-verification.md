# Physics 9702 Phase 7.5 · verification report

What was checked, how, and what the result was. One section per phase, added as each is done. Nothing here is a student result or a teacher's approval: there have been none.

Base: main at b8d2f38. Checks were run on 22 December 2026 on one computer (macOS, Node 24.18), against local Docker services only. Browsers were headless Chromium at set window sizes. **No physical phone or tablet was used.**

## Corrections of 22 December 2026

An [independent audit](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72) (`docs/audits/physics-phase-7-5-independent-audit.md` on that pull request) re-ran this report's claims. Everything below this section is left as it was written, so that the original evidence can still be read. Where a claim was wrong or too broad, it is listed here with what replaces it. The new evidence is in the [remediation report](physics-phase-7-5-remediation-verification.md).

| Claimed here | What the audit found | Now |
|---|---|---|
| 7.5.1: guest work never reaches the rehearsal database | A guest's "Report an issue" did, and browser removal left it there. Reproduced: one synthetic note still in the database after "No earlier work: Ready" | Reports are off in a rehearsal unless asked for, refused by the route itself, and withdrawn before a browser is cleared |
| 7.5.2: the marker accepts only the exact value or a correct rounding | It also accepted 5.000000004 for 5, and 17.32050807 and 17.32050809 for 10√3 | The allowance is one part in 10¹², not 10⁹, and more than ten figures is not marked |
| 7.5.2 and decision 8: staff can withdraw revision 1 | There is no control for one version. Hiding withdraws what students get now and everything before it | The advice is withdrawn. Answers on a replaced version are detected and named instead |
| 7.5.3: the coverage page's "reviewed" means checked by someone else | A point every part of which was approved by its own writer was labelled reviewed, though not pilot ready | A separate level, "approved, not yet checked by someone else" |
| 7.5.1 and 7.5.3: the preflight and the staff page agree on readiness | The preflight did not count open reports | Both read one calculation |
| 7.5.6: test sessions are kept out of the figures | A member of staff in a coded browser with the clock unmoved was a participant. `--through` did not cut off later events. People who never came back were in no denominator. A suggestion shown again after a lapsed visit in one tab was dropped | Each corrected, with a test that failed before |
| 7.5.6: no field is longer than 40 characters | True of fields, not of an event's ID | True of both |
| 7.5.6b: served text is kept safely between requests | A second request could empty the store while the first waited, leaving text missing | Each request builds from its own copy |
| 7.5.6b: a job stops at its spending limit | A job with no budget on record had no limit at all | Such a job takes no work |
| Scores and "done" in the summary tables | Several rested on the claims above | See the outcome for each finding in the remediation report. No score here is raised without new evidence |

## Audit findings reproduced before any change

| Finding | How | Result |
|---|---|---|
| A01 | The five answers from the audit, through the real `grade()` in `lib/course/practice/grade.ts` | All five are marked correct: 20.55, 17.66, 1.014, 14.76 and 5.05. **Confirmed. Still open** (7.5.2) |
| A03 | Read every caller of the server reporting client, and the key names in the local env files | **Confirmed, and wider than audited.** The server client had no development switch at all, and the local env holds the live project token. Signing in for the first time, the Clerk webhook, and the form and resource submission routes would each have sent a name and email address from a local build |
| A04 | Read `lib/course/server.ts` and the pilot switch. Ran the new preflight on an empty database | **Confirmed.** No published topic record means no 2.1 in the course and a 404 on the lesson, and pages are remembered for a day |
| A14 | Read `lib/course/content/live.ts` | **Confirmed in code.** One cache miss reads every revision of every stored item. Not measured |

Baseline before changes: `pnpm lint`, `pnpm typecheck` and `pnpm test` passed (website 1,294 passed and 369 skipped, bot 8 passed). The database suite passed 1,663 of 1,663 in 109 files. There were no failures before this work.

## 7.5.1 · Reproducible, private rehearsal

### What the plan asked for, and where the proof is

| Asked for | Result | Proof |
|---|---|---|
| One policy for reporting, off for local and test | Done. One rule, `lib/analytics/policy.ts`, used by the browser start-up file, the server client and the `/ingest` address | 34 tests in `lib/analytics/__tests__` |
| A test transport that records calls in memory | Done. Under test the stand-in keeps the last 200 calls. On a local build it keeps nothing | `server.test.ts` |
| No external request, no personal field | Done for local, test and rehearsal builds. The provider's server client is never built | `server.test.ts`, and the browser runs below |
| Development window events kept for QA | Unchanged | `lib/course/__tests__/track.test.ts` still passes |
| A fixture command, loopback only, disposable name, explicit flag | Done. `pnpm pilot:seed` | 9 tests in `target.test.ts`, and the refusals below |
| Run twice, same result | Done. Same fingerprint on a re-run, on a clean start, and in a second database | `fixture.db.test.ts`, and the transcript below |
| Course, topic, search and practice agree after a cold start | Done, on two clean starts | "Running site" checks below |
| A missing prerequisite is named | Done | 26 tests in `checks.test.ts`, the database test, and the negative run below |
| Read-only preflight: route, year, served revisions, stored overrides, indexes, staff, reporting | Done. `pnpm pilot:preflight` | Transcript below. A test confirms it changes nothing |
| Clock offset, storage, separate browser profiles | Done in the browser, where they can be seen: `/practice/rehearsal-check` | 12 tests in `browser.test.ts`, and the browser runs below |
| Switch off gives ordinary pages. A wrong year shows no draft | Done | "Switched off" and "Running site" below |
| Access, consent, custody, removal, retention, deletion check written down | Written, with the owner's decisions listed as not yet made | [Rehearsal guide](../plans/physics-phase-7-5-rehearsal.md) |

Not done, and why: tests for "no consent" and "consent withdrawn". **The site has no consent mechanism to test.** Logout sends nothing because nothing in the browser identifies a person (a test now fails if that changes). Whether production should ask for consent is an owner decision, listed in the tracker.

### Transcript

Commands were run from the repository root. Full output was kept during the session and is summarised here.

**Refusals**

| Command | Answer |
|---|---|
| `pnpm pilot:seed --db ralevel_pilot` | "seed" writes to ralevel_pilot. Add --disposable to confirm that everything in it can be thrown away. |
| `pnpm pilot:dev --db ralevel_dev` | Refusing database "ralevel_dev". A rehearsal database is named ralevel_pilot or ralevel_pilot_<label>. |
| `MONGODB_URI=…27027/ralevel_dev pnpm pilot:seed --disposable` | Name the rehearsal database: --db ralevel_pilot (the environment's address is ignored) |
| `pnpm pilot:seed --db ralevel_pilot --disposable --drop` | Unknown option --drop. |
| `pnpm pilot:preflight --db ralevel_pilot --url http://example.com` | Refusing http://example.com. A rehearsal is only ever checked on this computer. |

**Negative preflight**, `pnpm pilot:preflight --db ralevel_pilot_empty` on a database that does not exist: exit 1, "9 failed, 8 passed, 4 to read". Each failure names its fixture, for example "Missing fixture: no published Topic record matches as-level/kinematics/equations-of-motion. Without it the course lists no 2.1 and the lesson is a 404." The database list was the same before and after, so the preflight created nothing.

**Two clean starts.** Each was: seed with `--reset`, `pnpm pilot:dev`, preflight with `--url`, then the two-profile browser run.

| | Start 1 | Start 2 |
|---|---|---|
| Seed fingerprint | f4bc7bf52134cbca | f4bc7bf52134cbca |
| Records | 2 topics, 7 glossary, 2 library, 1 deck, 2 accounts, 9 answers, 4 follow-ups | The same |
| Offline preflight | Nothing failed, 17 passed, 4 to read | The same |
| Preflight with the running site | Nothing failed, 26 passed, 4 to read | The same |
| Browser run | 17 of 17 | 17 of 17 |
| Database after the guest sessions | Preflight still passes: only the two synthetic students | Counted directly: 2 accounts, 9 answers, 0 sets, 0 reports, as seeded |

The four notes to read are honest warnings, not passes: all 5 lesson sections are unreviewed drafts, all 50 questions are unreviewed drafts, no staff account exists in the database, and a browser can only be checked in the browser.

**Running site** (the nine extra checks): the site uses the named database, reports nothing and has no shared cache. It serves the same section and question versions the database names. The course page links to 2.1. The lesson opens as the reviewed reader with none of the placeholder text. Quick revision opens. Home's search list has the Motion graphs section. Practice gives five questions with no answers or marking in the reply. Asking for syllabus 2028–2030 shows none of the draft and says the site doesn't have those years.

**Listening address.** The server listened on `[::1]:3217` only. A request to the computer's network address was refused. Its only other connections were to `127.0.0.1:27028`.

**Switched off.** The site was started without the pilot switch against the same database. `--expect-off`: 3 of 3. The lesson is the older notes with none of the draft, `/practice` leads to the older practice page and serves no question, and the rehearsal route and `/practice/rehearsal-check` are 404.

### Two guest browser profiles

Profile one at 390 × 844, profile two at 1440 × 900, as separate browser contexts on one computer. Run on both starts with the same result.

| Check | Result |
|---|---|
| Profile one starts ready and clean | Pass |
| Profile one opens the lesson, starts a set of five and answers one question | Pass |
| On return, the check page finds "1 answer, 1 practice set" | Pass |
| Profile two starts clean, holding none of profile one's work | Pass |
| The two profile codes differ (for example D2CX-XR2L and 39HL-MTS2) | Pass |
| Profile two's mistakes page shows nothing to check | Pass |
| A clock moved one day ahead is flagged in profile two, goes back to today, and never moved in profile one | Pass |
| Profile one keeps its code across visits | Pass |
| Removal leaves only the profile code, and "No earlier work" reads Ready | Pass |
| No request to an analytics provider from either profile | Pass. 0 of 439 requests |
| `/ingest/decide` | 404 |
| No page errors | Pass |

**Where requests went (start 2):** 293 to `localhost:3217` and 142 to the sign-in provider's development instance, and nowhere else. The 142 were its scripts, its settings and its session set-up. It was told the address of one page per profile, `/practice/rehearsal-check`, because that page was opened first. No request to it held an answer, a name, an email address or the database name. This is a known limit, written up in the rehearsal guide.

### Screenshots

In [phase7-5](phase7-5/). Headless Chromium, not a physical device.

| File | Shows |
|---|---|
| [rehearsal-check-clean-390.png](phase7-5/rehearsal-check-clean-390.png) | A new profile: ready, only the code to write down |
| [rehearsal-check-returning-390.png](phase7-5/rehearsal-check-returning-390.png) | The same profile after one answer: earlier work found |
| [rehearsal-check-second-profile-1440.png](phase7-5/rehearsal-check-second-profile-1440.png) | A second profile: clean, different code |
| [rehearsal-check-clock-ahead-1440.png](phase7-5/rehearsal-check-clock-ahead-1440.png) | Clock one day ahead, flagged |
| [rehearsal-check-remove-confirm-390.png](phase7-5/rehearsal-check-remove-confirm-390.png) | The question asked before anything is removed |

### Automated checks after the change

| Check | Result |
|---|---|
| `pnpm lint` | Passed |
| `pnpm typecheck` (run with no development server running) | Passed, website and bot |
| `pnpm test` | Passed. Website 1,375 passed and 383 skipped, 94 files passed and 22 skipped. Bot 8 passed |
| Database suite, `MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run` | Passed. 1,758 of 1,758 in 116 files |
| Secret scan (ggshield) on every commit | No secrets found |

New tests: 95. Failures: none, before or after. No existing test was changed.

### Not tested

- Real sign-in. No account was signed in, so new-account and returning-account reporting were proved by tests that call the same code, not in a browser. Two real test accounts on one device, offline account switching and restore on a second device remain open (A05, phase 7.5.5).
- A physical phone or tablet, Safari, Firefox, or any assistive technology.
- A production build. Production reporting is deliberately unchanged, and proved only by tests that it still reports.
- The reporting provider's own project settings, such as session replay. They can only be seen in its dashboard.
- The student-test page that records observations. It needs a staff account, which needs a real sign-in.
- Any student, and any teacher review.

## 7.5.2 · Numerical marking contract

Run on 22 December 2026, on the branch stacked on 7.5.1. Same computer and services as above.

### Red before, green after

The tests were written first and run against the unchanged grader.

| Question | Exact answer | Wrong answer | Before | After | Still right |
|---|---|---|---|---|---|
| cyclist-brakes | 20.25 m | 20.55 | Marked right | Marked wrong | 20, 20.25 |
| kicked-ball | 17.32 m/s | 17.66 | Marked right | Marked wrong | 17, 17.3, 17.32 |
| bench | 1.00964 m | 1.014 | Marked right | Marked wrong | 1.01, 1.010 |
| return-time | 14.715 m/s | 14.76 | Marked right | Marked wrong | 14.7, 14.715 |
| cyclist | 5 m/s | 5.05 | Marked right | Marked wrong | 5, 5.0, 5e0 |
| stone-later | −4.62 m/s | +4.62 | Marked wrong already | Marked wrong | −4.62, -4.6 |

Before the change 11 of the 24 new contract tests failed, the five audit answers among them. After it all 24 pass. The same table passes through the check route (the one a set, a lesson's question and a later-day check all use) and through the staff preview.

### What the plan asked for, and where the proof is

| Asked for | Result | Proof |
|---|---|---|
| Separate exact, precision-limited and measured answers | Done. Each question's answer carries `marking`: exact, or measured with a range and a written reason. Too few figures is a third outcome, refused without being marked | `questions/types.ts`, `practice/precision.ts`, `grade.ts`. 26 tests in `precision.test.ts` |
| Compare with the correctly rounded value at the submitted precision, in the entered unit | Done | `marking-contract.test.ts`: every one of the 22 at its roundings, two units out in the last place, a tiny change, one figure, the wrong sign, scientific notation and each other unit |
| Ties, trailing zeros, exponent notation, negatives and zero stated | Done, and listed as rules 1 to 7 in the [proposed policy](physics-phase-7-5-teacher-review.md) | `precision.test.ts` |
| A different dimension is never reinterpreted | Done. The right number with the wrong kind of unit is wrong, with a reply about the unit | `marking-contract.test.ts`, and the unchanged `grade.test.ts` (40 tests) |
| A justified reading range for graphs, documented in the editor | Built: the staff editor has "How it is marked", and a reading needs a range and a reason of at least 20 characters. No question uses it yet | `content/checks.ts`, `schema.ts`, `EditorQuestion.tsx`. `checks.test.ts`, `editor-model.test.ts` |
| No blanket percentage | Done. A new revision with a bare range is refused by the content checks | `checks.test.ts` |
| Malformed, contradictory and too-imprecise answers stay editable and use no attempt | Done | `routes.test.ts`, `account.db.test.ts`: four such answers leave one row, the follow-up untouched and no study day |
| The audit's table in the pure grader, the API and a browser path | Done | `marking-contract.test.ts`, `routes.test.ts`, and the browser run below |
| All 22 typed-number revisions tested | Done | `marking-contract.test.ts`, `unmarkable.test.ts` |
| The same outcome from a preview, a new set and a lesson's question | Done. All three reach one `grade()`. The preview and the route give the same verdict, reply and answer for every probe | `routes.test.ts` |
| Hints and later-day clearance after wrong, invalid and correct answers | Done, on the kept-back question the audit used. 20.55 leaves the idea open and due the next day. 20.25, 20, 2.0e1 and 20.3 each clear it. The right answer with the hint leaves it open | `account.db.test.ts`, 10 new tests |
| Increment revisions, keep pinned sets reproducible, never change a past score | Done. Revision 2 of all 22, generated from revision 1 with only the marking changed. Revision 1 still marks as it did | `questions.test.ts`, `content.db.test.ts`, `marking-contract.test.ts` |
| Withdrawal and idempotency tests pass | They pass unchanged. One submission sent three times is one row and one study day | `account.db.test.ts` |
| A20 regression | Reproduced, fixed and tested: below | |
| A signed marking policy | **Not met, and can't be by engineering.** The policy is written out with seven questions for the reviewer. No one has signed it | [Teacher review](physics-phase-7-5-teacher-review.md) |

### A20 · a correction lost after a rejected number

**Reproduced first, in a real browser, with the reply held back by 1.5 s.** Type "abc" and press Check. While the request is away, type 2.00 and choose a unit. Result before the fix: the field still read "abc", no unit was chosen, and a reload brought back "abc". Nothing said why. The cause was in `usePracticeSession`: edits were dropped while a check was in flight, and even "abc" was sent to the server to be refused. Saving and reloading were never at fault, which is why the audit could not isolate it.

**The fix.** What can't be marked (not a number, no unit, a unit that contradicts the typed one, nothing chosen) is refused in the browser by the same function the server runs, so nothing is sent and there is no wait. While a real answer is away being marked, its fields are read-only, dimmed and marked busy.

| Check, at 390 × 844, reply held back 1.5 s | Before | After |
|---|---|---|
| "abc" is refused at once, with nothing sent | A request was sent | Pass. 0 requests |
| The corrected number and unit are kept | **Fail.** "abc", no unit | Pass. 2.00 and m s⁻² |
| After an immediate reload | **Fail** | Pass |
| After a later reload | **Fail** | Pass |
| No attempt and no study day from any of that | Pass | Pass |
| Offline: the answer is still there, with "Try again" | Fail, it held "abc" | Pass |
| Offline twice: still no attempt | Pass | Pass |
| While it is being marked the answer is visibly held | **Fail.** Editable, edits dropped | Pass |
| One submission ID across both failures and the retry | | Pass |
| Exactly one attempt once it gets through | | Pass |
| 2.00 m s⁻² is marked right | | Pass |
| One study day, counted once | | Pass |

12 of 12 after the fix. "Exact choice order" is covered by the existing order tests, which pass unchanged.

### The marking contract in a browser

The question at the end of the Projectiles section (20 cos 30° = 17.32 m s⁻¹), in a fresh guest profile for each answer, on the rehearsal site.

| Typed | Result |
|---|---|
| 17.66 | Not quite |
| 17, 17.3, 17.32, 17.320508, 1.732e1 | Right |
| 17.4, 17.0, −17.3 | Not quite |
| 2e1 | Refused: "Give at least 2 significant figures." Nothing used up |
| 17.66 at 1440 wide | Not quite |
| Every request named revision 2 | Pass |

12 of 12.

### The rehearsal still works

| | Result |
|---|---|
| Seed twice with `--reset` | Fingerprint 802df5decd818da1 both times. It changed from 7.5.1's because the questions changed, so the fixture is now version 2 |
| Synthetic student A, B | 3 to check again and 0 cleared, 0 and 1 cleared: as designed, under the new rule |
| Offline preflight | Nothing failed, 18 passed, 4 to read. The new check reads "All 22 say how they are marked" |
| Preflight with the running site | Nothing failed, 27 passed, 4 to read |
| The 7.5.1 two-profile privacy run | 17 of 17. No analytics request |

### Screenshots

In [phase7-5](phase7-5/). Headless Chromium, not a physical device.

| File | Shows |
|---|---|
| [marking-near-miss-wrong-390.png](phase7-5/marking-near-miss-wrong-390.png) | 17.66 for 17.32 m s⁻¹ is "Not quite", with the answer and a new question tomorrow |
| [marking-near-miss-wrong-1440.png](phase7-5/marking-near-miss-wrong-1440.png) | The same at 1440 wide |
| [marking-two-figures-right-390.png](phase7-5/marking-two-figures-right-390.png) | 17, a correct two-figure rounding, is "Right" |
| [marking-number-refused-390.png](phase7-5/marking-number-refused-390.png) | "abc" refused in the page, the answer still editable |
| [marking-number-right-390.png](phase7-5/marking-number-right-390.png) | The corrected 2.00 m s⁻², marked right after two offline tries |

### Automated checks after the change

| Check | Result |
|---|---|
| `pnpm lint` | Passed |
| `pnpm typecheck` (no development server running) | Passed, website and bot |
| `pnpm test` | Passed. Website 1,442 passed and 395 skipped, 97 files passed and 22 skipped. Bot 8 passed |
| Database suite | Passed. 1,837 of 1,837 in 119 files |
| Secret scan (ggshield) on every commit | No secrets found |

New tests: 79. **Existing tests that were changed, and why.** Each one asserted the old range rule or assumed a question has a single revision, both of which this phase changes on purpose:

- `content.db.test.ts`: on the first database run 12 tests failed, because they walk the review workflow on `p21-cyclist` from revision 1 and that question now has two. They now use a multiple-choice question, with every assertion unchanged, and two new tests cover a two-revision question.
- `checks.test.ts`, `questions.test.ts`, `bank.test.ts`, `build.test.ts`, `coverage.test.ts`, `diff.test.ts`, `editor-model.test.ts`: read the newest revision where they read the first, and expect a marking rule where they expected a range.
- `grade.test.ts` (40 tests of the old behaviour on hand-made questions) passes untouched.

Failures at the end: none.

### Not tested

- Whether the rule matches what Cambridge would accept. That is the reviewer's decision, and no reviewer has looked.
- The staff editor's new "How it is marked" control in a browser. It needs a signed-in staff account. Its model, schema and checks are tested.
- A signed-in student in a browser. The later-day check was tested through the same route with a test account in the database suite.
- A physical phone keyboard, Safari or Firefox.
- A measured ("read from a graph") question end to end with real content. None exists yet.

## 7.5.3a · Review controls

Run on 22 December 2026, on the branch stacked on 7.5.2. Same computer and services as above. This part builds what a review is recorded with. It reviews nothing, and nothing below is an academic approval.

### A10 reproduced first

Before the change, coverage counted items. Its own test expected the first drafts of 2.1 to be "9 of 9 ready" once one account approved everything. It did not ask who wrote what was approved, whether a point had a quick revision statement, or whether two questions were one question with new numbers.

### What the plan asked for, and where the proof is

| Asked for | Result | Proof |
|---|---|---|
| Tell "written", "reviewed" and "pilot ready" apart | Done. Each syllabus point has one level, and a list of what stands between it and the next | `content/coverage.ts`. `coverage.test.ts`, 21 tests |
| Each point tied to its explanation, example or figure, exact quick statement, question in the lesson, two different ordinary questions and one kept back | Done. The quick statement is new: the edition names words that one statement must contain, and the statement found is shown to the reviewer | `editions/physics-9702-2025-2027.ts`, `coverage.ts` |
| Don't count a shared asset twice without a reviewer's reason | Done. A block or statement already counted for an earlier point, and a question that is another in different clothes, are "counted twice" and don't count. A reviewer who wrote neither can record why they differ, in 20 characters or more | `content/alike.ts`, `workflow.ts` `addNote`. `coverage.test.ts`, `workflow.test.ts` |
| A second reviewer when the approver wrote the revision, or an independent, version-linked check | Done. An approval by the writer is recorded and doesn't count. It counts when someone else approves, or records their own check of the exact version students get. The writer can't vouch for their own version | `content/types.ts` `independentlyReviewed`, `workflow.ts`. `workflow.test.ts`, 14 new tests |
| An edit or a withdrawal ends readiness | Done. A check belongs to one revision number, so a new revision is unchecked, and the old check stays in the history. An edit in progress, a hidden item and an open student report each block "pilot ready" | `coverage.test.ts`, `workflow.test.ts` |
| Keep restore history | Done. A restored version is traced back to who wrote and checked the original | `workflow.test.ts`: "follows a restored version back…" |
| The pilot decision uses it | Done. The pilot gate counts points that are pilot ready, and its label reads "Every syllabus point is reviewed by someone who didn't write it" | `course/pilot-study-server.ts`, `pilot-study.ts`. `pilot-study.test.ts`, `pilot-study.db.test.ts` |
| Through the staff routes, for a signed-in reviewer | Done in the database suite, with test accounts in the test database | `staff-routes.db.test.ts`, 3 new tests |

The five tests the plan names:

| Test asked for | Test |
|---|---|
| A missing quick statement | `coverage.test.ts`: "a quick statement that is missing", "…that was reworded away" |
| A duplicate reskin | "a kept-back question that is another one in different clothes", "two practice questions that are one question with new numbers" |
| Self-only approval | `coverage.test.ts`: "an approval by whoever wrote it". `workflow.test.ts`: "doesn't count an approval by its own writer" |
| A stale note | `workflow.test.ts`: "goes stale with the version it was about", "stops counting when the text changes, and the old check stays in the record" |
| A hidden question | `coverage.test.ts`: "a hidden question" |

### What the controls found in the first drafts

Run on the real 2.1 content, they report three gaps that the old count passed. None is fixed in this part. Each is a question in the [teacher review](physics-phase-7-5-teacher-review.md), and 7.5.3b drafts answers to the first two.

| Point | Gap |
|---|---|
| 2.1.2 Represent motion with graphs | No quick revision statement is about drawing or sketching a motion as a graph |
| 2.1.3 Displacement from the area under a velocity–time graph | The question kept back (drone) is the lesson's own question (robot) with the graph mirrored and new numbers |
| 2.1.5 Acceleration from the gradient of a velocity–time graph | Its worked example is the one already counted for 2.1.3 |

With every draft approved by one reviewer who wrote none of them, the count would be 9 points, 8 written, 6 reviewed, 6 pilot ready. With nothing approved, as now, it is 8 written and none reviewed.

The rehearsal preflight now reports this on every run:

```
NOTE  Syllabus points ready for a pilot
      0 of 9 ready for a pilot. 0 reviewed, 8 written.
      Not all written: 2.1.2 (Quick revision statement: missing)
      Counted twice: 2.1.3 (p21-drone looks like p21-robot. …)
      Counted twice: 2.1.5 (Already counted for 2.1.3. …)
…
Nothing failed, 18 passed, 5 to read.
```

Seeding twice with `--reset` still gives fingerprint 802df5decd818da1: this part changes no lesson or question.

### Screenshots

In [phase7-5](phase7-5/). **These are the staff components rendered from the real 2.1 content with the site's own stylesheet, not the signed-in staff pages.** Those pages need a real sign-in, and none was used. Headless Chromium, not a physical device.

| File | Shows |
|---|---|
| [coverage-first-drafts-1024.png](phase7-5/coverage-first-drafts-1024.png) | The coverage list for the first drafts: every point "written", none reviewed |
| [coverage-gaps-and-blockers-1024.png](phase7-5/coverage-gaps-and-blockers-1024.png) | The same after one reviewer approves everything: the three gaps, and what blocks each point |
| [coverage-gaps-and-blockers-390.png](phase7-5/coverage-gaps-and-blockers-390.png) | The same at 390 wide |
| [who-checked-self-approved-390.png](phase7-5/who-checked-self-approved-390.png) | "Who has checked this version" when only the writer has approved it |

### Automated checks after the change

| Check | Result |
|---|---|
| `pnpm lint` | Passed |
| `pnpm typecheck` (no development server running) | Passed, website and bot |
| `pnpm test` | Passed. Website 1,475 passed and 398 skipped, 98 files passed and 22 skipped. Bot 8 passed |
| Database suite | Passed. 1,873 of 1,873 in 120 files |
| Secret scan (ggshield) on every commit | No secrets found |
| CI on the 7.5.2 pull request (#63) | 4 of 4 passed |

New tests: 36. **Existing tests that were changed, and why.**

- `coverage.test.ts`: rewritten. It read one `ready` flag, which no longer exists, and expected "9 of 9" for the first drafts. That expectation was the audit's finding, so it is replaced by the three gaps above.
- `pilot-study.test.ts`, `pilot-study.db.test.ts`: the gate's label changed to say who must have reviewed.
- Rehearsal `checks.test.ts`: the list of notes a clean rehearsal prints gained "points".

Failures at the end: none.

### Not tested

- The staff coverage page, the item page and the two new buttons in a browser. They need a signed-in staff account. Their logic is tested through the routes, and the components are rendered in tests.
- Any real review. No reviewer has used these controls.
- Whether the look-alike check would catch a reskin that is both reworded and redrawn. It caught the one pair in the 50 that it should and flagged no other.

## 7.5.3b · Content corrections

Run on 22 December 2026, on the branch stacked on 7.5.3a. Same computer and services as above. **Everything written here is a draft that waits for a Physics reviewer. Nothing below is an academic approval, and no teacher or student has seen it.**

### What changed, and what did not

- **Revision 2 of the 2.1 lesson**, in `lessons/physics-9702-2-1.r2.ts`. Revision 1 is kept byte for byte: a test holds its fingerprint (9adeb89cedd1d88e), so it can't be edited by accident. Four sections have a second revision. Projectiles is unchanged.
- **One new question**, p21-shuttle, kept back for a later day on 2.1.3. The drone, which it replaces there, becomes ordinary practice. 51 questions now.
- **A new kind of task**: something to write or sketch on paper before the worked steps are shown.
- No existing question's text, answer or marking changed. No block that a question or a syllabus point links to was removed.

### What the plan asked for, and where the proof is

| Asked for | Result | Proof |
|---|---|---|
| The reversing car first travels back towards its origin and may later pass it | Drafted, in "reading velocity–time graphs", and the opening question no longer asks whether it is "still getting further" | `lesson-revision-2.test.ts`, "audit A18". Browser, both widths |
| Contrast two positions with equal negative velocity | Drafted as a small table: −2 m s⁻¹ at +6 m and at −6 m. The numbers are recomputed in the test | Same |
| Explain the apex from continued gravitational acceleration | Drafted: the weight still acts, the change in velocity doesn't pause, and a zero at one instant says nothing about the acceleration. "Would hang there" is gone | Same |
| 2.1.2: a labelled sketch with rest and reversal | Drafted: a ball rolled up a ramp, caught and held. Steps and a five-line self-check. The worked numbers follow from u = 3 m s⁻¹ and a = −1.5 m s⁻² | "audit A09", and `write-first.test.tsx` |
| 2.1.6: hide the next line, eliminate t from the definitions, include a = 0 | Drafted. The steps are folded until asked for. The step that removes t says it divides by a. A new step reaches the same result without dividing, checked numerically for a = 0 | Same |
| 2.1.8: hide the method, then ask how to start and stop timing, define h, repeat, plot and evaluate a bias | Drafted. What starts and stops the timer, and where h is measured from, moved out of the text and caption into the hidden steps | Same. See the limit below |
| Reveal existing worked steps and a short self-check | Done. Every step revision 1 showed is still shown | Same |
| No auto-marking of writing, and no credit toward delayed clearance | Done by construction: there is nothing to type, and the task isn't a question. Opening it sends nothing | `write-first.test.tsx`: no input, textarea, form or button. Browser: 0 requests on opening, at both widths |
| 2.1.3: reserved transfer beyond changing signs or numbers, with reasoning on a flat interval | Drafted: p21-shuttle. It needs the areas, then reasoning about a flat part below the axis. The look-alike check that caught the drone finds no question like it | `kept-back-signed-area.test.ts`, 6 tests. Browser, on a later day |
| Review every outgoing link in the lesson | Done. Both revisions link only to glossary terms, 7 of them, all present in the rehearsal's glossary. No web address anywhere in the lesson | `lesson-revision-2.test.ts`, "links out of the lesson". Preflight: "All 7 are present" |
| Recheck equation rendering | Done by machine: every formula in revision 2 passes the same KaTeX check as revision 1, and no formula failed to draw in the browser | `lessons.test.ts` (now reads revision 2), browser |
| Recheck angle depth, shared time, free-flight assumptions, uncertainty language, scales and text alternatives | **Not done.** These are judgments about teaching. They are written as questions for the reviewer | [Teacher review](physics-phase-7-5-teacher-review.md) |
| If an asset fails, withhold it and recalculate | Nothing was withheld. The coverage count is recalculated from the content on every run | |
| No paid generation | None used | |
| **Exit:** 9/9 traceable, a reviewer's approval, rollback shown | **Not met.** 9 of 9 written, 0 reviewed. A reviewer is not available, so the content stays in internal QA, as the plan says. Restoring an older revision is covered by the existing workflow tests on disposable records | |

**A limit to say plainly.** The apparatus figure still marks h on the drawing, from the bottom of the ball. The figure is shared with revision 1 and was not redrawn. The task therefore asks which distance h is "and why", which the drawing doesn't answer.

### Coverage, before and after

The 7.5.3a controls, run on each state. "First drafts" is revision 1 with the drone kept back, rebuilt in the tests so the finding stays on record.

| | First drafts | Revision 2 |
|---|---|---|
| 2.1.2 | No quick statement, no task to write | Both there |
| 2.1.3 | Kept-back question repeats the lesson's | Kept-back question is new reasoning |
| 2.1.5 | Example counted for 2.1.3 already | **Still so.** Left for a reviewer |
| 2.1.6, 2.1.8 | No task to write | Both there |
| Written, of 9 | 6 | 9 |
| Would be reviewed if one independent reviewer approved everything | 4 | 8 |
| Reviewed today | 0 | 0 |

The count of written first drafts fell from the 8 reported in 7.5.3a to 6 because coverage now also asks three points for a task to write. That is the A09 finding, now counted.

### In a browser

The rehearsal site as a guest, headless Chromium at 390 and 1440 wide. 61 of 61.

| Check | 390 | 1440 |
|---|---|---|
| The new opening question | Pass | Pass |
| The reversing car, and two positions with one velocity | Pass | Pass |
| The top of the flight | Pass | Pass |
| Each of the three tasks: asks first, says it isn't marked | Pass | Pass |
| Each: steps hidden until asked | Pass | Pass |
| Each: nothing to type or send, and opening it sends nothing | Pass | Pass |
| Each: its one control is 44px tall | Pass | Pass |
| The text above the experiment task doesn't give the method away | Pass | Pass |
| No sideways scrolling, no formula failed, no console error | Pass | Pass |
| Quick revision has the three new statements | Pass | |

The first run showed the two-positions table cramped at 390, with four narrow columns. It was turned on its side (three columns) and the run repeated.

**The new question on a later day.** A guest misses the lesson's own question on signed areas, and the test clock moves one day on.

| Step | Result |
|---|---|
| "Review mistakes" says the idea is ready to check, and what was missed | Pass |
| "Try a new question" gives the shuttle, not a question met before | Pass. Sent as p21-shuttle, revision 1 |
| "It is at rest, because the line is flat" | Not quite, with the reply about a flat line. The idea stays open, next check tomorrow |
| In a fresh profile, "passes its starting point at 8 s" | Right. Nothing is left to check |

13 of 13 across the two runs.

### The rehearsal still works

| | Result |
|---|---|
| Seed twice with `--reset` | Fingerprint 157ed5f79fd19ddf both times. Fixture version 3: the saved section now carries the revision students get |
| Offline preflight | Nothing failed, 18 passed, 5 to read. "quantities r2 draft, motion-graphs r2 draft, equations r2 draft, free-fall r2 draft, projectiles r1 draft". "51 of 51 are unreviewed drafts". "0 of 9 ready for a pilot. 0 reviewed, 9 written" |
| Synthetic students | A: 3 to check again, 0 cleared. B: 0 and 1 cleared. As designed |
| The 7.5.1 two-profile privacy run | 17 of 17. No analytics request |

### Screenshots

In [phase7-5](phase7-5/). Headless Chromium, not a physical device.

| File | Shows |
|---|---|
| [write-first-sketch-folded-390.png](phase7-5/write-first-sketch-folded-390.png) | 2.1.2: the sketching task before the steps are asked for |
| [write-first-sketch-open-1440.png](phase7-5/write-first-sketch-open-1440.png) | The same opened, at 1440 wide |
| [write-first-derive-open-390.png](phase7-5/write-first-derive-open-390.png) | 2.1.6: the derivation opened, with the a = 0 step and the self-check |
| [write-first-measure-g-folded-390.png](phase7-5/write-first-measure-g-folded-390.png) | 2.1.8: the experiment task, method hidden |
| [write-first-measure-g-open-1440.png](phase7-5/write-first-measure-g-open-1440.png) | The same opened, at 1440 wide |
| [lesson-reversing-car-390.png](phase7-5/lesson-reversing-car-390.png) | Two positions with one velocity |
| [lesson-top-of-flight-390.png](phase7-5/lesson-top-of-flight-390.png) | The top of the flight |
| [quick-motion-graphs-390.png](phase7-5/quick-motion-graphs-390.png) | Quick revision for motion graphs |
| [later-day-shuttle-390.png](phase7-5/later-day-shuttle-390.png) | The new question, given on a later day |
| [later-day-shuttle-wrong-390.png](phase7-5/later-day-shuttle-wrong-390.png) | A wrong choice, its reply, and the test clock a day on |

### Automated checks after the change

| Check | Result |
|---|---|
| `pnpm lint` | Passed |
| `pnpm typecheck` (no development server running) | Passed, website and bot |
| `pnpm test` | Passed. Website 1,518 passed and 398 skipped, 102 files passed and 22 skipped. Bot 8 passed |
| Database suite | Passed. 1,916 of 1,916 in 124 files |
| Secret scan (ggshield) on every commit | No secrets found |

New tests: 43. **Existing tests that were changed, and why.** The first database run had 17 failures and the first unit run 15. Every one assumed something this part changes on purpose: that the drone is the question kept back, or that a lesson section has one revision in code.

- `coverage.test.ts`, `review-controls.test.tsx`: the gaps are still asserted, against the first drafts rebuilt by a shared helper, and new tests show which ones revision 2 closes.
- `bank.test.ts`: reads the kept-back question from the bank where it named the drone.
- `account.db.test.ts`: the later-day tests name the shuttle as the question kept back. With the drone now ordinary practice there are two fair "similar" questions, so the tests accept either and use the one given. Running out of questions takes one more answer.
- `build.test.ts`, `drafts.db.test.ts`, `staff-routes.db.test.ts`: hide or approve "the newest revision" where they said "revision 1". One gained a check that a note on the older revision is refused.

Failures at the end: none.

### Not tested

- Whether any of the new text is right, clear or pitched correctly. No reviewer has read it.
- Whether students do the tasks, or learn from them. No student has seen them, and a task on paper leaves nothing to count.
- The staff editor's new "Ask students to write or sketch it first" fields in a browser. They need a signed-in staff account. The model, schema, checks and differences are tested.
- A physical phone, Safari or Firefox, a screen reader, and 200% zoom. The last three are part of 7.5.4.

## 7.5.4 · Discovery, navigation and reading

Audit findings A06, A11, A16 and A19. Branch `feat/physics-7-5-4-discovery-reading`, stacked on 7.5.3b. Everything below was run on 22 December 2026 against the disposable rehearsal database (fixture version 3, fingerprint 157ed5f79fd19ddf), as a guest, in headless Chromium. Nothing was run on a physical phone.

### Reproduced first

Each finding was reproduced at 1440, 1024, 768, 390 and 320 wide before any code changed.

| Finding | What the unchanged site did | Before |
|---|---|---|
| A06 | Home's Physics tile had one link, to `/resources/physics`. The course page's "Start here" opened 1.1 Physical quantities, the older notes, at every width. Nothing told the two kinds of lesson apart | [home](phase7-5/7-5-4-home-before-1440.png), [course 390](phase7-5/7-5-4-course-before-390.png), [course 1440](phase7-5/7-5-4-course-before-1440.png) |
| A11 | At 320 the sections button read "2.1 sectio…", cut short, and showed the current section's title in the same button once scrolled. "Notes" and "Quick" were 40 px wide. Gutters were 20 px | [quick 320](phase7-5/7-5-4-quick-before-320.png), [lesson 390](phase7-5/7-5-4-lesson-before-390.png) |
| A16 | The chapter page linked the one lesson twice, as "Open lesson" and again as "2.1 Equations of motion", and said nothing about what it teaches | [chapter](phase7-5/7-5-4-chapter-before-1440.png) |
| A19 | "All Physics flashcards" opened a library whose only deck is Waves, with no way back to the lesson. Past papers the same | (the after screenshots below show the same pages with the way back) |

Notes looked the same as the audit's capture: one course row, then boxed subject tiles of equal weight ([before](phase7-5/7-5-4-notes-before-1440.png)).

### What changed

- **Home.** A subject that has a course with a verified syllabus gets a tile that names it ("Cambridge · 9702 · Exams in 2025–2027"). With no level chosen on this device the tile offers "AS Level" and "Full A Level" once. After a choice the whole tile opens the course at that level and the two links go. "Community resources" is always its own link to the library. The hero, the search and the four shortcuts are untouched. There is no shortcut to 2.1 anywhere on Home.
- **Notes.** While such a course exists, the community list below it is plain divided rows, not boxes. The search still lives in the address, so Back restores it.
- **Course page.** One flat pale cyan strip: "AS Level · Exams in 2025–2027 · 1 interactive topic", the lesson's title, and one filled blue button. It resumes the exact section and view of an interactive lesson, and otherwise starts the first interactive lesson. Older notes can't take the strip over: read 1.1 and the strip still offers 2.1, while the list marks 1.1 "Last opened". The syllabus keeps its official order, and each row says "Interactive lesson" or "Older notes" in words. The count reads "Of 32 syllabus topics: 1 interactive lesson, and older notes for 1 topic." where it used to read "Lessons published for 2 of 32 syllabus topics." The glossary, papers, decks and library stay after the syllabus.
- **Chapter page.** For a chapter with one written lesson: the lesson's own opening question as its purpose, one button, and the section links under "Sections". The second link to the lesson is gone. Chapters with several lessons, and every chapter of a course without a verified syllabus, are unchanged.
- **Reader.** The button always reads "Sections". The place ("2.1 · Equations for uniform acceleration") is on its own line under the bar, wraps when long, and hangs below the bar without taking space, so the page never moves when the title changes length. Tabs are at least 44 px wide. Gutters are 16 px below 640. The row wraps before it squeezes.
- **Library and back.** From a course with written lessons, the links to flashcards, past papers and resources carry the address they were opened from. The library shows "Back to your notes" only when that address is a course, chapter or lesson page on this site. The lesson's flashcards link now says "(not sorted by topic)".

Which notes are "interactive" is a fact in the course's data (a lesson written for this edition that students are being served), passed to the pages. Nothing is decided from a title, a topic number or a count of sections.

### What the plan asked for, and where the proof is

| The plan | Result | Proof |
|---|---|---|
| First lesson within three actions from Home | **Two.** "AS Level" on the Physics tile, then "Start lesson" | Journey run, steps 1 and 2 |
| Or one search result | Pass, by keyboard and by touch | Journey run |
| No board asked for again | Pass | Journey run |
| A clear way to the library | "Community resources for Physics" on the tile | `discovery.test.tsx`, journey run |
| Pilot navigation scoped to its edition, no global 2.1 shortcut | The tile and the strip come from the course's own data, and exist only for a course with a verified syllabus | `view.test.ts`, `catalogue.db.test.ts` "pilot off", `discovery.test.tsx` |
| One pale cyan strip with stage, edition, scope and one filled blue action | Pass. Right-aligned at 1440, full width under the copy at 390 | Journey run, [course 390](phase7-5/7-5-4-course-after-390.png), [resume 1440](phase7-5/7-5-4-course-resume-1440.png) |
| Resume first, then the pilot start | Pass, to the exact section and view | Journey run, step 7 |
| Official order kept, older notes told apart in words, not counted as interactive | Pass | `view.test.ts`, `discovery.test.tsx`, journey run |
| Chapter with one topic: purpose, section links, one button | Pass at 1440 and 390 | Journey run, [chapter](phase7-5/7-5-4-chapter-after-1440.png) |
| Chapter and older lesson addresses kept | No address changed. The marker never appears in a link | `view.test.ts` "keeps the marker out of every address" |
| Reader at 390 and 320: 16 px gutters, one toolbar of 44 px targets named Sections, Notes, Quick, Practice | Pass at both | Journey run, [390](phase7-5/7-5-4-reader-toolbar-390.png), [320](phase7-5/7-5-4-reader-toolbar-320.png) |
| If it doesn't fit, the place gets its own wrapping row | The place always has its own row | [390 at 200%](phase7-5/7-5-4-reader-toolbar-390-zoom200.png) |
| Section heading stays in the document | Pass | Journey run |
| Focus returns after Escape | Pass. Choosing a section focuses its heading, which isn't under the bar | Journey run |
| Rail of 230–260 px at 1024 and above | 240 px, unchanged | [lesson 1024](phase7-5/7-5-4-lesson-after-1024.png) |
| At 768, a sheet if the prose would be squeezed | The sheet, as before | [768](phase7-5/7-5-4-reader-toolbar-768.png) |
| Keep the mapping guards for flashcards. With no matching deck, only the labelled general link | Pass. No link claims a deck for 2.1 | `discovery.test.tsx`, journey run, and the guards' own tests in `server.db.test.ts` |
| A withdrawn link, and a validated return, when a verified mapping is supplied | **Deferred.** No approved outline exists, so there is no mapping to withdraw. The return is built and validated | `return.test.ts` |

### The five searches

Typed into Home's search at 1440. The first result was opened.

| Search | Opened by | First result | Lands on |
|---|---|---|---|
| 9702 2.1 | Arrow keys and Enter | Equations of motion · Lesson 2.1 | The lesson |
| equations of motion | Arrow keys and Enter | Equations of motion · Lesson 2.1 | The lesson |
| 9702 past papers | Arrow keys and Enter | Physics past papers | `/resources/physics#papers` |
| Physics questions | Click | Equations of motion questions · Practice 2.1 | Practice, with 2.1 chosen |
| 9702 velocity time graph | Click | Motion graphs · In 2.1 Equations of motion | The lesson at `#motion-graphs`, heading 128 px from the top. Back returns to Home |

"equations of motion" was also opened by touch at 390.

### The journey run

80 of 80, as a guest. No request went to an analytics address.

| Part | Checks |
|---|---|
| Home to the lesson by taps at 390, and Home again once a level is chosen | 10 |
| The five searches, and one by touch | 8 |
| Notes: one course row, a plain list, the search kept on Back | 4 |
| Chapter page at 1440 and 390 | 6 |
| Reader at 390 and at 320: toolbar names and sizes, the place line, gutters, no sideways scroll, the page keeping its height, Escape and focus, choosing a section, Quick and back, save and undo, a section in the address beating the remembered place, "Continue from", a removed section, the graph by arrow keys | 36 |
| Course page: resume, older notes, the count, the order | 7 |
| Flashcards and papers and back, and four made-up return addresses refused | 9 |

Two checks failed on the first run and were mistakes in the script, not the site: it counted the sign-in provider's requests as "leaving the machine" (they are expected, and no analytics request was made), and it changed only the fragment of an open page where it meant to load one.

**Accessibility run, 16 of 16.** Contrast of every new piece of text is between 5.93 and 10.35 to 1, measured from the computed colours. Tab goes Sections, Notes, Quick revision, Practice, with a visible focus ring. With reduced motion the sheet doesn't animate. The sheet has a name, and the place line starts "Now reading:" for a screen reader.

**200% zoom.** Run as half-width layouts at twice the pixel density. At 720 px (a 1440 desktop) the toolbar is one row. At 195 px (a 390 phone) it wraps to two rows with every control whole and on screen. At that width the site's header and the answer boxes of some questions run off the side, as they did before this phase. That is not fixed here.

### Earlier runs repeated

| | Result |
|---|---|
| The 7.5.3b lesson run | 61 of 61 |
| The 7.5.1 two-profile privacy run | 17 of 17, twice. No analytics request |
| Preflight against the running site | Nothing failed, 27 passed, 5 to read |

The privacy run stopped at its fourth step the first time. The cause was the script: it looked for a multiple-choice question by its radio buttons, and a typed-number question has radio buttons too, for its unit. The random set happened to start with one. The script now looks for the number box. Nothing in the site had changed.

### With the pilot off

Not opened in a browser: a second development server without the rehearsal's settings could report to live analytics, so none was started. The proof is in tests.

- `catalogue.db.test.ts`, "pilot off": no lesson is marked interactive, the count reads "32 lessons published.", and no course has a verified syllabus, so Home and Notes are given none.
- `discovery.test.tsx`: without such a course the subject tiles, their links and the list's layout are exactly the old ones, and the start card is the old one.
- `view.test.ts`: the marker is set only when asked for.
- Pages still read nothing per request. The way-back link reads the address in the browser, after loading.

One thing does change everywhere: a library page opened with a `from` address that names a course page shows "Back to your notes". No page of a course without written lessons adds that address.

### Screenshots

In [phase7-5](phase7-5/). Headless Chromium, not a physical device. The audit's own captures in `phase7/` are untouched.

| Page | 1440 | 1024 | 768 | 390 | 320 |
|---|---|---|---|---|---|
| Home | [after](phase7-5/7-5-4-home-after-1440.png) · [before](phase7-5/7-5-4-home-before-1440.png) | [after](phase7-5/7-5-4-home-after-1024.png) | [after](phase7-5/7-5-4-home-after-768.png) | [after](phase7-5/7-5-4-home-after-390.png) | [after](phase7-5/7-5-4-home-after-320.png) |
| Notes | [after](phase7-5/7-5-4-notes-after-1440.png) · [before](phase7-5/7-5-4-notes-before-1440.png) | [after](phase7-5/7-5-4-notes-after-1024.png) | [after](phase7-5/7-5-4-notes-after-768.png) | [after](phase7-5/7-5-4-notes-after-390.png) | [after](phase7-5/7-5-4-notes-after-320.png) |
| Course | [after](phase7-5/7-5-4-course-after-1440.png) · [before](phase7-5/7-5-4-course-before-1440.png) | [after](phase7-5/7-5-4-course-after-1024.png) | [after](phase7-5/7-5-4-course-after-768.png) | [after](phase7-5/7-5-4-course-after-390.png) · [before](phase7-5/7-5-4-course-before-390.png) | [after](phase7-5/7-5-4-course-after-320.png) |
| Chapter | [after](phase7-5/7-5-4-chapter-after-1440.png) · [before](phase7-5/7-5-4-chapter-before-1440.png) | [after](phase7-5/7-5-4-chapter-after-1024.png) | [after](phase7-5/7-5-4-chapter-after-768.png) | [after](phase7-5/7-5-4-chapter-after-390.png) | [after](phase7-5/7-5-4-chapter-after-320.png) |
| Lesson, top | [after](phase7-5/7-5-4-lesson-after-1440.png) | [after](phase7-5/7-5-4-lesson-after-1024.png) | [after](phase7-5/7-5-4-lesson-after-768.png) | [after](phase7-5/7-5-4-lesson-after-390.png) · [before](phase7-5/7-5-4-lesson-before-390.png) | [after](phase7-5/7-5-4-lesson-after-320.png) |
| Quick revision, top | [after](phase7-5/7-5-4-quick-after-1440.png) | [after](phase7-5/7-5-4-quick-after-1024.png) | [after](phase7-5/7-5-4-quick-after-768.png) | [after](phase7-5/7-5-4-quick-after-390.png) | [after](phase7-5/7-5-4-quick-after-320.png) · [before](phase7-5/7-5-4-quick-before-320.png) |

| File | Shows |
|---|---|
| [7-5-4-home-physics-tile-390.png](phase7-5/7-5-4-home-physics-tile-390.png) | The Physics tile before a level is chosen |
| [7-5-4-course-resume-1440.png](phase7-5/7-5-4-course-resume-1440.png) | The strip resuming a section, action on the right |
| [7-5-4-reader-toolbar-390.png](phase7-5/7-5-4-reader-toolbar-390.png), [320](phase7-5/7-5-4-reader-toolbar-320.png), [768](phase7-5/7-5-4-reader-toolbar-768.png) | The toolbar while reading, with the place on its own line |
| [7-5-4-reader-toolbar-390-zoom200.png](phase7-5/7-5-4-reader-toolbar-390-zoom200.png) | The same at 200% zoom |
| [7-5-4-reader-sections-sheet-390.png](phase7-5/7-5-4-reader-sections-sheet-390.png) | The sections sheet, opened from the keyboard |
| [7-5-4-flashcards-back-to-notes-390.png](phase7-5/7-5-4-flashcards-back-to-notes-390.png) | Flashcards, with the way back |
| [7-5-4-papers-back-to-notes-390.png](phase7-5/7-5-4-papers-back-to-notes-390.png) | Past papers, with the way back |

### Automated checks after the change

| Check | Result |
|---|---|
| `pnpm lint` | Passed. 0 errors, and the same 25 warnings as before |
| `pnpm typecheck` (no development server running) | Passed, website and bot |
| `pnpm test` | Passed. Website 1,545 passed and 400 skipped, 104 files passed and 22 skipped |
| Database suite | Passed. 1,945 of 1,945 in 126 files |
| Secret scan (ggshield) on every commit | No secrets found |

New tests: 29 (7 in `view.test.ts`, 5 in `return.test.ts`, 15 in `discovery.test.tsx`, 2 in `catalogue.db.test.ts`). No existing test was changed, and none failed at any point.

### Not tested

- A physical phone. Every width here is a desktop browser's window, and a real keyboard, notch or thumb was never involved.
- A screen reader. Names, roles and the reading order were checked through the browser's accessibility tree, which is not the same as listening to one.
- Safari and Firefox.
- A signed-in student, whose profile already names Physics 9702. Notes reads that on the server and the code for it is unchanged, but this phase's runs were all as a guest.
- Whether students find the lesson faster, or understand "Older notes". No student has seen it.
- A matched flashcard deck, and withdrawing one. There is no verified mapping to test with.
- The pilot switched off, in a browser. See above.


## 7.5.5 · Returning students, identity and recovery

Audit findings A05, A07, A12 and A13, and the dashboard's lesson count left over from A06. Branch `feat/physics-7-5-5-return-identity`, stacked on 7.5.4. Everything below was run on 22 December 2026 against the disposable rehearsal database (fixture version 3, fingerprint 157ed5f79fd19ddf), as a guest, in headless Chromium, with the test clock for later days. No real sign-in was used and no account was created: signed-in behaviour is shown by tests with made-up accounts. Nothing was run on a physical phone.

### Reproduced first

A guest answered a set of five, missed all five, and came back the next day.

| Finding | What the unchanged site did | Before |
|---|---|---|
| A07 | Results ended "Saved on this device. Sign in to keep your work on all your devices." The notebook ended "From your answers on this device. Sign in to keep them on all your devices." | [results](phase7-5/7-5-5-before-results-390.png), [notebook](phase7-5/7-5-5-before-notebook-day0-390.png) |
| A12 | Results: "Read A negative acceleration isn't always slowing down, then try more questions on the same ideas." with one button, "Practise what you missed". Next day's dashboard: "Check 5 ideas again. You missed a question on the sign of an acceleration yesterday. You'll get one new question on each idea." Home: "5 questions are ready for you today" | [results](phase7-5/7-5-5-before-results-390.png), [dashboard](phase7-5/7-5-5-before-dashboard-day1-390.png), [notebook](phase7-5/7-5-5-before-notebook-day1-390.png) |
| A13 | With every question on one idea answered, the notebook's one action was to read the section, and opening a check showed a notice with "Back to your mistakes" and nothing else | In code and in the first run of the script below, before the repeat existed |

### What changed

- **One sentence for a guest.** "These answers stay in this browser. Sign in to save future work across devices." It comes from one place (`GuestNote`) and is used before a set, on the results and in the notebook. Saving a section as a guest says "Saved in this browser". The dashboard's link says "Sign in to save future work". Nothing that happens on sign-in changed: guest work is never moved by it.
- **The offer after sign-in** does what it did (it adds the work only when "Add to my account" is pressed). Its words now say the work "stays here, and out of your account, unless you add it", and "Leave it" answers "Left where it is. It's still in this browser, and you'll see it when you're signed out." It used to vanish without a word.
- **One next step.** The notebook, the dashboard and Home take their words from one description of the step. It names the first idea ("Review converting units"), gives that idea's own reason, counts the rest ("3 other ideas due"), says what opens ("One new question on each of the 4.") and labels the button with the number ("Check 4 ideas"). The notebook adds a quiet "Only this one". Only ideas with a new question ready are counted, and a sitting is five at most: with more due, it says "each of the first 5".
- **Results.** "Start with **converting units**: read *Braking to a stop*, then try a new question on it." Then "3 other ideas missed. Each has its own worked solution below." The button is "Practise converting units", and "Practise all 4 ideas" is the quiet one.
- **Flashcards can hold a check back for a day, not for good.** On the day a check falls due, due cards are still the first suggestion until they are opened. A check left from an earlier day goes ahead of them.
- **Nothing new left on an idea.** The notebook says so and that the idea stays open, puts the worked steps first, and offers "Repeat a question". The repeat is the question answered longest ago. It is never given while any new question is left, the kept-back one included. It opens labelled as a repeat that "won't change your first-try score or clear the idea". It is not a check, so a right answer clears nothing.
- **The dashboard's lessons.** While a course has lessons written for it, those are what the dashboard offers next and counts: "1 of 1 lesson marked read", where it would have counted all 32 published topics.

### What the plan asked for, and where the proof is

| The plan | Result | Proof |
|---|---|---|
| The one sentence before sign-in, and in guest results, saved sections and the notebook | Pass. Saved sections say "Saved in this browser", which is the same promise in the space a button has | `next-step.test.tsx` "what a guest is told", next-step run |
| Never copy existing guest work automatically | Pass. Nothing of a guest's is queued for any account until that person asks | `handoff.test.ts`, `owners.test.ts` "never queues a guest's work" |
| One primary action with scope: "Review sign of acceleration", then "3 other ideas due" | Pass, on four pages | `notebook-types.test.ts` "nextCheck", `next-step.test.tsx`, next-step run |
| "Check 4 ideas" only if all four are available | Pass. The number is the count of ideas with a new question ready, and the browser run opened exactly that many, each on a different idea | `notebook-types.test.ts` "promises a question only for ideas that have a new one ready", next-step run |
| Show why, the next date and a quiet switch | The reason is the first idea's own. The date is on each row ("Ready", "Tomorrow"). "Show something else" on the dashboard, "Only this one" in the notebook | next-step run |
| Don't attribute every error to the same cause | Pass. The reason and the count are separate sentences, and the count never mentions a mistake | `notebook-types.test.ts`, `study-dashboard.test.ts` |
| When variants run out: the exact worked step, a labelled repeat, unresolved status kept | Pass | `pick.test.ts`, `bank.test.ts`, `account.db.test.ts` "offers a labelled repeat…", no-new-question run |
| Expose the shortage to staff | Already there since Phase 6: the admin course page counts ideas that students have run out of, with no names. Still counted after a repeat. **It counts accounts only**: a guest's answers never leave their browser, so a guests-only trial shows staff nothing here | `account.db.test.ts` "counts, for staff…" and the new repeat test |
| First-attempt denominator separate from hints, skips, repeats, withdrawn and extra items | Unchanged and already separate. A repeat leaves the first-try count exactly as it was | `account.db.test.ts` (evidence equal before and after three repeats), `follow-up.test.ts` "isEvidence", `session.test.ts` |
| Account matrix with authorised test users A and B | **Not run with real accounts: needs the owner.** Run with made-up owners in tests, client and server | See the matrix below |
| Day +1, local midnight and a time-zone change | Already covered, and rerun | `follow-up.test.ts` "calendar boundaries", `time-zones.test.ts` (12), `account.db.test.ts` "time zones" (4) |
| A hinted answer, an immediate retry or the same question never clears. A fresh correct unhinted answer does | Already covered, rerun, and now also true of the new repeat | `account.db.test.ts` "the exit test" (9), `follow-up.test.ts` |
| Due cards do not indefinitely suppress review | Pass, by a change: one day at most | `study-dashboard.test.ts` "lets due cards hold a check back for one day and no longer" |

### The identity matrix

Made-up owners only: "guest" is a browser with nobody signed in, A and B are account IDs. Pass means a test asserts it. No real person's data was used.

| Step | Sets and answers | Seen questions | Checks inside lessons | Read marks | Place | Saved sections | Weekly goal | Queue of unsent changes |
|---|---|---|---|---|---|---|---|---|
| Guest works | own | own | own | own | own | own | own | none, ever |
| A signs in | none of the guest's | none | none | none | none | none | default | empty |
| A works | own only | own only | own only | own only | own only | own only | own | A's only, nothing of the guest's |
| A signs out | the guest's again, byte for byte | same | same | same | same | same | same | none |
| B signs in | none of A's or the guest's | none | none | none | none | none | default | empty |
| B works | own only. A's unchanged | same | same | same | same | same | same | B's only. A's unchanged |
| Signed out again | the guest's, unchanged | same | same | same | same | same | same | none |

All 56 cells pass in `handoff.test.ts`. The guest's work after sign-in: offered and sent nowhere until asked (pass); left, it stays in the browser unsent (pass); added, it goes to that one account and is then gone from the browser so it is not offered to the next account (pass); asked about again only for something newer (pass).

On the server (database suite, made-up accounts): another student sees none of it in the notebook, a set or a similar question; identical sets and submissions from two students stay apart; a request that names account A while B is signed in, or while nobody is, is refused and writes nothing; imported answers never touch another account; the same submission sent three times counts once; the same set sent twice, or at once, is one set.

**Not shown by any of this:** that the sign-in provider hands the site the right account, that switching account while offline behaves, and that a second device restores the account's copy. Those need two real test accounts. Until that run passes, a trial must be guests only, each with their own persistent browser profile and no account handoff.

### The next-step run

`next55.mjs`, 43 of 43, at 390 and at 1440. A guest answers five, reads the results, opens the notebook, comes back a day later, and presses each button. The script reads what the set request returned, so "opens what it says" is measured and not assumed.

| Check | 390 | 1440 |
|---|---|---|
| Before starting, the one sentence | pass | pass |
| Results name the first idea and what to read, count the others, and the button practises the named idea | pass | pass |
| "Practise <idea>" opens one new question | pass | pass |
| Results show the sentence once, and fit the width | pass | pass |
| Same day: "Nothing to check today", ready tomorrow | pass | pass |
| Next day, notebook: "Review <idea>", its own reason, "N other ideas due. One new question on each of the M." | pass (4 ideas) | pass (5 ideas) |
| The number on the button equals the ideas marked "Ready" | pass | pass |
| Dashboard: same title, count and action, with "Show something else" | pass | pass |
| Home: same title | pass | pass |
| "Check M ideas" opens M questions, one per idea, all new, all checks | pass (4) | pass (5) |
| "Only this one" opens one | pass | pass |
| No request to an analytics address | pass | pass |

### The no-new-question run

`gap55.mjs`, 23 of 23, at 390 and at 1440. The guest's answers were written into the browser's own storage in the form the site leaves them (all five questions on "areas on velocity–time graphs" answered, the kept-back one wrong yesterday). That is a shortcut to the state, not a claim that a student got there: the server still marked every answer itself.

| Check | Result |
|---|---|
| The notebook says there is no new question and that the idea stays open | pass |
| The worked steps are the first action, the repeat the quiet one | pass |
| Nothing is called ready or cleared, and no check is offered | pass |
| Opening a check for it says so, keeps it on the list, and offers a labelled repeat | pass |
| The repeat that opens is labelled, and is the question answered longest ago | pass |
| Answered right, the idea is still open, the same day and a day later | pass |
| Home offers no check for it | pass |

### Earlier runs repeated

| | Result |
|---|---|
| The 7.5.4 journey | 80 of 80 |
| The 7.5.4 accessibility run | 16 of 16 |
| The 7.5.3b lesson run | 61 of 61 |
| The kept-back question on a later day, answered right, and answered wrong | 6 of 6, and 7 of 7. The script now looks for "Review areas on velocity–time graphs" where the notebook used to say "Ready to check:" |
| The 7.5.1 privacy run | 17 of 17 |
| `pnpm pilot:preflight` against the running site | Nothing failed, 27 passed, 5 to read |

The rehearsal site stopped once during this phase, when its background time limit ran out. One journey run failed part-way for that reason and passed when repeated.

### Screenshots

| | |
|---|---|
| Results | [390](phase7-5/7-5-5-results-390.png), [1440](phase7-5/7-5-5-results-1440.png) |
| Notebook, same day | [390](phase7-5/7-5-5-notebook-day0-390.png), [1440](phase7-5/7-5-5-notebook-day0-1440.png) |
| Notebook, next day | [390](phase7-5/7-5-5-notebook-day1-390.png), [1440](phase7-5/7-5-5-notebook-day1-1440.png) |
| Dashboard, next day | [390](phase7-5/7-5-5-dashboard-day1-390.png), [1440](phase7-5/7-5-5-dashboard-day1-1440.png) |
| Home, next day | [390](phase7-5/7-5-5-home-day1-390.png), [1440](phase7-5/7-5-5-home-day1-1440.png) |
| The check, opened | [390](phase7-5/7-5-5-check-opened-390.png), [1440](phase7-5/7-5-5-check-opened-1440.png) |
| No new question: notebook | [390](phase7-5/7-5-5-gap-notebook-390.png), [1440](phase7-5/7-5-5-gap-notebook-1440.png) |
| No new question: opening a check | [390](phase7-5/7-5-5-gap-page-390.png), [1440](phase7-5/7-5-5-gap-page-1440.png) |
| The labelled repeat | [390](phase7-5/7-5-5-gap-repeat-390.png), [1440](phase7-5/7-5-5-gap-repeat-1440.png) |
| After a right repeat | [390](phase7-5/7-5-5-gap-after-repeat-390.png), [1440](phase7-5/7-5-5-gap-after-repeat-1440.png) |
| Before | [results](phase7-5/7-5-5-before-results-390.png), [notebook same day](phase7-5/7-5-5-before-notebook-day0-390.png), [notebook next day](phase7-5/7-5-5-before-notebook-day1-390.png), [dashboard](phase7-5/7-5-5-before-dashboard-day1-390.png) |

### Automated checks after the change

| | Result |
|---|---|
| `pnpm lint` | 0 errors. 25 warnings, all there before Phase 7.5 |
| `pnpm typecheck` | 0 errors |
| `pnpm test` (website) | 1,579 passed, 403 skipped (the database tests, run below) |
| Database suite against the local test database | 1,982 of 1,982 in 128 files |
| Secret scan on every commit | Clean |

37 new tests. One existing test was replaced, not loosened: `study-dashboard.test.ts` "names one missed idea, or counts several" expected the old words ("Check 2 ideas again", "one new question on each idea"), which are the wording A12 is about. Its replacement asserts the new words exactly. No other existing test changed.

### Not tested

- **Real sign-in.** No account was signed in. The offer after sign-in, "Leave it", "Add to my account", switching accounts, offline switching and a second device were not opened in a browser.
- A physical phone, a screen reader, Safari and Firefox.
- Whether a student predicts what "Check 4 ideas" opens, or understands "repeat". The script checks the site keeps its word, not that the word is understood.
- The staff count of ideas that have run out, in a browser. The admin pages need a staff sign-in. It is asserted in the database suite.
- The pilot switched off, in a browser. With it off there is no course practice, and the routes these pages call answer 404: that is asserted in the route tests.
- Local midnight on a real clock. The day boundaries are tests with fixed instants and time zones, and the browser runs used the test clock.

## 7.5.6a · Measurement

Audit finding A08. Branch `feat/physics-7-5-6-measurement`, stacked on 7.5.5. Run on 22 December 2026 against the disposable rehearsal database (fixture version 3, fingerprint 157ed5f79fd19ddf), as a guest, in headless Chromium. **Every event below was made by a script or a test. None is a student's.** No analytics service was contacted, and nothing about production reporting changed.

7.5.6 is in two pull requests: this one for measurement, and 7.5.6b for the three reliability findings (A14, A15, A17).

### Reproduced first

One missed question was followed through the unchanged `lib/course/track.ts`: a guest misses a question on areas under a velocity–time graph, and next day answers a new one on the same idea, right, without the hint.

| What an analyst would ask | What the unchanged events said |
|---|---|
| Which idea was missed? | Nothing. `practice_answer_checked` had a random ID, `source`, `outcome`, `hint` and `extra`. No idea, no topic |
| Which set did the answer belong to? | Nothing. The answer's ID and the set's ID could not be joined |
| Was the next day's right answer on a new question, or one seen before? | Nothing. Both are `source: "review"`, `outcome: "right"` |
| Was the check due, or taken early? | Nothing. An early check and a due one sent the same event |
| Did the idea clear? | Nothing. No event said so. It had to be guessed from a right answer |
| How many ideas came due, so that "cleared" has something to be out of? | Nothing |
| Was a suggestion shown before it was followed or skipped? | Nothing. Only following and skipping were events |
| Did the student mark the lesson read? Take the mark back? | Nothing |
| How long were they working? | Nothing |
| Is this the same person as yesterday? A tester? | Nothing outside production. Local events had no ID, visit, day or person of any kind |

**Confirmed.** A delayed success, a repeat, an early check and a hinted answer could not be told apart, and no rate had a denominator.

### What changed

- **Every event is recorded with the same six things:** its own ID, a random visit ID, the browser profile's random code (when a rehearsal gave it one), "guest" or "account", the student's local day, and whether it belongs to a real session or a test one.
- **Six new events,** and new fields on three old ones. The table below is the whole contract.
- **Clearing is read, not guessed.** `mistake_cleared`, `review_due` and `practice_answer_classed` are made from the notebook, which is the server's own record of each idea for an account and the same rules run in the browser for a guest. So a cleared idea is the follow-up actually closing.
- **A set says where it was started:** the lesson, practice setup, results, the notebook, the dashboard or Home. The link carries one word (`from=lesson`). It is never sent to the server.
- **Time in use** on lesson and question pages, counted only while the page is visible, focused and touched within the last 30 seconds.
- **Where events go.** Production reports exactly the events and fields it reported before this phase, by an allow-list in the code. The new events and fields are not sent by production: turning them on is the owner's decision (decision 14). Every other build reports nowhere. A rehearsal build also keeps the events in that browser's own storage, once per event ID, and the rehearsal check page can download them as a file.
- **`pnpm pilot:report`** reads downloaded files and prints each figure with what it is out of.

### The event contract

Common to every recorded event:

| Field | What it is | What it is not |
|---|---|---|
| `id` | The same for the same happening after a reload or in another tab. For an answer, the server's submission ID. For "this idea came due", the course, idea and day. For something that can happen again (a lesson opened), the visit and what was opened | Not a person. Not readable as a question |
| `visit` | Random. One sitting in one tab. A new one after 30 minutes away | Not kept after the tab closes |
| `cohort` | The browser profile's random code from the rehearsal check page, such as `ABCD-2345` | Not an account, a name or an email. Absent outside a rehearsal |
| `stream` | `cohort` for a real session. `qa` when there is no code or the test clock is on | |
| `who` | `guest` or `account` | Never which account |
| `day`, `at` | The student's local calendar day, and the time | |

Each event's own fields (`course` is on all of them):

| Event | Fields | New |
|---|---|---|
| `lesson_opened`, `lesson_view_switched` | `topic`, `view` | |
| `lesson_read_changed` | `topic`, `read` (true or false) | New |
| `practice_set_started` | `id`, `source` (topic or review), `questions`, and now `origin`, `topic`, `early`, `repeats` | Fields |
| `practice_answer_checked` | `id`, `source` (set, lesson or review), `outcome`, `hint`, `extra`, and now `set`, `skill`, `topic`, `fresh` | Fields |
| `practice_feedback_opened` | `id`, `part` | |
| `practice_set_completed` | `id`, `source`, `answered`, and now `questions`, `skipped`, `withdrawn` | Fields |
| `review_check_opened` | `id`, `ideas` | |
| `review_due` | `id`, `skill`, `due`, `available` (whether a new question is ready) | New |
| `practice_answer_classed` | `id`, `skill`, `kind` (first, retry, repeat or delayed), `outcome`, `hint`, `on` | New |
| `mistake_cleared` | `id`, `skill`, `missed`, `cleared`, `days` | New |
| `dashboard_suggestion_shown` | `id`, `suggestion` (its kind) | New |
| `dashboard_suggestion_followed`, `dashboard_suggestion_skipped` | `suggestion` | |
| `active_time` | `id`, `place` (lesson or practice), `seconds`, `topic` | New |

Never recorded: what was typed or chosen, a unit, a question's or lesson's words, a question's ID in readable form, a name, an email, an account ID, a page address. `skill` is the idea's short code, such as `signed-area`. No string longer than 40 characters is kept: a longer one is replaced by a short code of itself at the point of recording.

### How each figure is counted

One participant is one profile code. An event with no code is counted nowhere, and the report says how many there were.

| Figure | Counted | Out of | Kept apart |
|---|---|---|---|
| Study sessions | Visits in which an answer was checked, a set started or a read mark changed | | Visits that only opened pages |
| Time in use | Seconds, with two tabs open at once counted once | | Hidden, unfocused or untouched time: zero |
| Lesson marked read | People whose last word on the lesson was "read" | People who opened it | A mark taken back |
| Notes to practice | People who started a set from the lesson in the visit they opened it | People who opened it | Sets started from anywhere else |
| Questions inside the lesson | People who answered one | People who opened it | |
| Sets finished | Sets with a completion | Sets started | Finished with a skip; with a withdrawn question |
| Ideas cleared | One for each person and idea whose follow-up closed | Ideas that came due **with a new question ready** | Ideas that came due with no new question, counted separately and in neither number |
| Delayed accuracy | First check of each due idea that was right without the hint | Due ideas actually attempted | Never tried; right only with the hint. A repeat, a retry and an early check are never in it |
| Suggestions followed | One for each visit and kind | Suggestions shown in that visit | "You're up to date", which is not a suggestion |
| Came back | People with something done on a later day | Everyone | |
| Within seven days | People with something done on days 1 to 7 | People whose seven days are over | Everyone else, counted as not yet known |

The made-up cohort in `metrics.test.ts` has a student who clears one idea and never tries another, one who needs the hint first, one who never returns, one whose seven days are not over, and a tester with the clock moved. The same report comes out with the record doubled and in five shuffled orders.

### In a browser

`events56.mjs`: one guest, two days by the test clock, at 390 px. **29 of 29.**

| | Result |
|---|---|
| A new profile has a code and no record | Pass |
| 20 s of scrolling on the lesson is counted (10 to 40 s allowed for the count's grain) | Pass: 25 s in the run kept below |
| 20 s with the window out of focus, pointer still moving | Zero added |
| 35 s untouched | Zero added |
| Reloading the results page | No answer, set or completion added. Every event ID is in the record once |
| Six answers recorded, one inside the lesson and five in the set, each with its set, its idea and whether the question was new | Pass |
| The set says it was started from the lesson, and its completion says 5 questions, 0 skipped, 0 withdrawn | Pass |
| Marking read, unmarking and marking again | Three events, true, false, true |
| The dashboard opened twice in one visit | One suggestion shown |
| Next day: the ideas that came due, each with a question ready | Recorded, in the test stream, dated a day later |
| The check opened from the notebook, answered right without the hint | `practice_answer_classed` delayed, right, no hint. `mistake_cleared` once, 1 day. The first miss is classed first, wrong |
| No field named for an answer, a name, an email, a title or an address. Nothing typed or chosen in the record. No string over 40 characters | Pass, **after a fix**: see below |
| The check page says how many events, downloads them as `rehearsal-record-<code>.json`, and "Remove this browser's study data" empties the record | Pass |
| Requests to an analytics address, or posted to any other site | None |

**Two things the browser run found that the tests had not.** The first run failed two checks: an answer inside a lesson recorded its `set` as the lesson's full address with the question's ID at the end (66 characters, containing "robot"). The contract test could not see it, because it checks sample events and not what callers pass. Fixed twice over: that caller now sends a short code, and the recorder itself now shortens any string over 40 characters, with a test. Then, running the downloaded record through the report showed "You're up to date" counted as a suggestion nobody followed. It is now counted apart, with a test.

The same record through `pnpm pilot:report`:

```
1 file, 35 events read.
Counting real sessions only. Sessions with the test clock on, or with no participant code, are left out.

People: 1 (1 without an account, 0 signed in). Visits with something done: 1. Events: 24.
Time in use: 25 seconds in all, on lesson and question pages only.
Lesson marked read: 1 of 1 who opened it.
Went from the lesson to a set in the same visit: 1 of 1 who opened it.
Answered a question inside the lesson: 1 of 1 who opened it.
Sets finished: 1 of 1 started (0 with a question skipped, 0 with a question withdrawn).
Ideas cleared: 0 of 0 that came due with a new question ready. Came due with no new question: 0.
First check of a due idea right without the hint: 0 of 0 attempted (0 came due, 0 never tried, 0 right only with the hint).
Dashboard suggestions followed: 0 of 0 shown. Visits with nothing to suggest: 1.
Came back on a later day: 0 of 1.
Came back within seven days: 0 of 0 whose seven days are over (0 on day seven itself; 1 not counted because their seven days are not over).
```

The second day is missing from it on purpose: it was made with the test clock, so it is a test session. With `--stream qa` the same file gives "Ideas cleared: 1 of 5 … First check of a due idea right without the hint: 1 of 1 attempted (5 came due, 4 never tried…)".

### What the plan asked for, and where the proof is

| The plan | Result | Proof |
|---|---|---|
| Start with an in-memory test sink and a manual observer sheet. No live tracking for a local study | Done. In memory, and in the browser's own storage for a rehearsal. The observer sheet is in the beta protocol (7.5.7) | `track.test.ts` "what is recorded with every event", browser run: no analytics request |
| Common fields: random cohort ID, visit, event ID, edition, topic, source, local day, guest or account | Done, with one gap: practice events carry the syllabus years in `course`, lesson events carry the course without them (the lesson is the same for both sets of years) | `track.test.ts`, the contract above |
| Set ID, coarse skill, eligible, fresh, hint, attempt class and outcome only where needed | Done | `notebook-events.test.ts` (8), `track.test.ts` |
| Derive correction from the actual follow-up transition | Done: from the notebook's own record | `notebook-events.test.ts` "says an idea was cleared, with the days it took", "classes each answer as the server did" |
| Count a displayed recommendation once per visit and suggestion | Done | `track.test.ts`, browser run |
| Never send answers, labels, names, email, contact or identifying URLs | Done, and the recorder now enforces a length | `track.test.ts` "what an event may carry" (widened to all 15 events and the new fields), "keeps no string long enough…", browser run |
| Separate QA and cohort streams | Done | `track.test.ts`, `metrics.test.ts`, browser run |
| Deduplicate across reloads and tabs using stable event IDs | Done. Shown across a reload in the browser and in tests. **Two tabs at once was shown by test only**, not in a browser | `track.test.ts` "gives the same event ID to the same answer after a reload…", "is kept in this browser only in a rehearsal build, once for each event ID", `metrics.test.ts` "is the same when the whole record is given twice, or in any order" |
| Explicit read and unread, recommendation displayed, eligible due task, cleared task, active interval | Done | The contract above |
| 30-second idle cutoff, 15-second heartbeats, stop on blur or hide, one active tab, cap the final interval | Done. Only a focused page counts, so two windows cannot both count, and the report counts overlapping time once | `active-time.test.ts` (11), browser run |
| Document the threshold as an operational choice | Done, in the code, the rehearsal guide and here | |
| Hidden and idle minutes contribute zero | Pass | `active-time.test.ts`, browser run |
| Reconstruct each metric from a synthetic cohort including non-returners, retries and a censored last day | Done | `metrics.test.ts` (25) |
| Replay twice and recover one denominator per eligible person and skill | Done | `metrics.test.ts` "is the same when the whole record is given twice, or in any order", "counts an idea cleared once for each person…" |

### Earlier runs repeated

All against this branch: rehearsal evidence 17 of 17 (the new storage entry is removed with the rest, and still nothing is reported). Lesson 61 of 61. Journey 80 of 80. Accessibility 16 of 16. Next step 43 of 43. No new question 23 of 23. Next-day check 6 of 6 answered right and 7 of 7 answered wrong. Preflight against the running site: nothing failed, 27 passed, 5 to read.

### Screenshots

| | |
|---|---|
| The session record on the rehearsal check page | [390](phase7-5/7-5-6-session-record-control-390.png), [1440](phase7-5/7-5-6-session-record-control-1440.png) |

Nothing a student sees changed in this phase, so there is nothing else to show.

### Automated checks after the change

| | Result |
|---|---|
| `pnpm lint` | 0 errors. 25 warnings, all there before Phase 7.5 |
| `pnpm typecheck` | 0 errors |
| `pnpm test` (website) | 1,646 passed, 403 skipped (the database tests, run below) |
| Database suite against the local test database | 2,049 of 2,049 in 132 files |
| Secret scan on every commit | Clean |

67 new tests: `track.test.ts` +17, `metrics.test.ts` 25, `active-time.test.ts` 11, `notebook-events.test.ts` 8, `addresses.test.ts` 6. One existing assertion changed: the announcement on the window now also carries `meta`, so "announces the event on the window and never reports" expects it. The contract tests were widened to all 15 events and the new fields, not loosened.

### Not tested, and what an analyst still cannot tell

- **No student.** Every number above is from a script. Whether the figures mean anything about learning is the beta's question, and a cleared idea is still one multiple-choice or typed answer.
- **Production.** The new events and fields are not sent by production, so nothing here was seen in the analytics provider, and the live site's reporting is what it was. Decisions 1, 2, 3 and 14 come first.
- **A signed-in session.** "account" is set from the page's own knowledge of who is signed in and is covered by a test. It was not seen in a browser: that needs a real sign-in.
- **Two tabs at once, in a browser.** Covered by tests on the recorder and the report.
- **A participant who clears their browser, or uses two profiles,** is two people to the report. The session sheet is the only check.
- **Reading without touching.** More than 30 seconds without a key, tap or scroll is not counted, so time on a long worked example is under-counted. The observer's own timing is the check.
- **Time on the dashboard, the notebook, the course page and results** is not counted. Only lesson and question pages have the meter.
- **Whether a set was abandoned or is still open.** A started set with no completion is both.
- **Which syllabus years a lesson was read under.** Practice events say. Lesson events do not.
- A physical phone. Touch and scroll are listened for, and were tried only in desktop Chromium.

## 7.5.6b · Reliability and regression

Findings A14, A15 and A17, and the plan's regression list. Two faults that no finding names were met on the way and are fixed here: hiding a draft left the newer draft in front of students, and a link tapped in a lesson could be lost while the reader scrolled. Each was reproduced before it was changed.

Nothing in this phase spent money, called an AI, or touched a database other than the two local test ones.

### Reproduced before any change

| Finding | What the unchanged site did | How it was shown |
|---|---|---|
| A14 | Building a course read the full text of every revision of every stored item, including edits no student can be given. One approval made it read all of them again. Every request also read every revision's details, text aside | `live.db.test.ts`: "measures the old read against the new, as the history grows". The old read is kept in the test and run against the same records |
| A15 | Course pages remembered an older topic record for 86,400 seconds, and search for 3,600. The two could disagree for 23 hours. Nothing in the site ever dropped the older records' tag. The script meant for that, `scripts/invalidate-cache.ts`, cannot work: the call it makes is refused outside the running server | `surfaces.db.test.ts`: "is remembered everywhere after it is unpublished, because nothing told the site". `cache.test.ts`: "is refused outside a request to the running server" |
| A17 | A drafting job had no limit and no cost. `draft-types.ts` and `drafts.ts` held no field for either | Read in code, as the audit did. Before the change the new tests could not be written: there was nothing to assert on |
| Hiding a draft (new) | An item whose two newest versions are both first drafts written in the code was hidden by its older one. Staff saw "Hidden". Students were still given the newer one. This is every one of the 22 typed-number questions since 7.5.2 and every lesson section since 7.5.3b | With the fix taken out, three tests in `build.test.ts` and one in `surfaces.db.test.ts` fail |
| A lost tap (new) | In a lesson, a link tapped just before the reader scrolled past a section heading did nothing. The lesson writes the section into the address as it is read, the framework treats that as a navigation of its own, and a navigation of its own cancels the one still loading. On a quick connection the gap is too short to meet. With the next page delayed by 1.5 seconds it happened every time | `race56.mjs`, before the fix: 2 of 4. The two without scrolling arrived. The two with scrolling stayed on the lesson |

### A14 · What a course read costs

`lib/course/content/live.ts` now makes two narrow reads where it made one wide one.

- **On every request:** each item's place, approvals and hidden list, and for each revision a student could be given, its number, date and origin. No text. Revisions written by a person or an AI that are not approved are left out altogether.
- **Only when something is missing:** the text of exactly the revisions being served that it does not already hold.

It holds up to 2,000 texts. Past that it lets go of all of them and reads the served ones again, so the limit cannot leave a course half built.

Measured on the local test database, with the pilot's 56 stored items and 82 served revisions. "Edits" is how many unapproved edits each item carries.

| Edits per item | Old: revisions read | Old: kB | New, nothing held: revisions | New: kB | New, already held |
|---|---|---|---|---|---|
| 0 | 82 | 205 | 82 | 194 | 0 |
| 5 | 362 | 865 | 82 | 194 | 0 |
| 20 | 1,202 | 2,848 | 82 | 194 | 0 |
| 80 | 4,562 | 10,779 | 82 | 194 | 0 |

| | Old | New |
|---|---|---|
| Read on every request, as edits per item go 0 → 80 | 14 → 249 kB | 14 kB throughout |
| After one approval, with 80 edits per item | 4,563 revisions, 10,780 kB | 1 revision, 1.4 kB |
| After a restore | Everything again | 1 revision |

Times were 2 to 40 ms for the old read and 2 to 15 ms for the new, on one computer with the database beside it. They say nothing about a hosted database. The counts and sizes are the finding.

Production is given no first draft however the read is narrowed: "gives production no first draft, however the read is narrowed".

**Saving an answer and opening the notebook** (`lib/course/practice/record.ts`) were measured and not changed. The count is the database's own, from its profiler.

| One student's saved answers | Saving one answer examines | Opening the notebook examines |
|---|---|---|
| 50 | 10 records | 107 |
| 500 | 82 | 1,043 |
| 5,000 | 790 | 10,397 |

Saving an answer reads that student's answers on that one idea, about twice. The notebook goes through that student's whole course twice. Neither ever reads another student's rows. At the 5,000 mark both took under 20 ms here. A pilot student will have tens of answers, so this is bounded and left alone. An index on student, course, question and time would remove most of it. Adding one changes a production database, so it is the owner's to approve and is not done.

### A15 · What students see after a record changes

Two kinds of record feed a course page, and they were always different.

**Lessons and questions reviewed in the site** were already dropped from memory the moment they changed. That is now tested across every place a student can meet them.

**Older topic records**, changed by scripts outside the site, were the finding.

What changed:

- Every course read keeps an older topic record for one hour, as search always did. It was a day (`lib/course/cache.ts`, one constant used by `server.ts` and `catalogue.ts`). Search and the course page can no longer disagree.
- A course's pages are filed under two tags: the course's own, and the one the older records were always meant to be dropped by.
- Staff get one quiet button at the foot of the course review page, "Refresh student pages now". It drops both tags. It changes no record. It exists only while the pilot is on, needs course staff access, and refuses a request from another site.

| | Before | After |
|---|---|---|
| A reviewed section or question is withdrawn | Gone at once from the lesson. Not tested elsewhere | Gone at once from the lesson, the course page, the chapter, search, practice and its own address. Back at once when shown again |
| An approved question | Counted at once | Counted at once everywhere, and not counted once withdrawn |
| A restored version | At once | At once |
| An older record unpublished by a script, staff do nothing | Search within the hour. Course page within the day | Search and course together within the hour. The lesson's own address within the day (see below) |
| The same, and staff press Refresh | No such control. The script fails | Gone from every place at once |
| One course changes | | Only that course's pages are dropped |

**Left alone, and why.** The lesson's own address is read by the older site's reader (`lib/data/curriculum.ts`), which keeps for a day. It serves every subject's notes with the pilot off, so shortening it changes the live site's load for a pilot-only gain. The Refresh button does drop it. With the pilot off there is still no working way to refresh the older site, and there never was. That is decision 17.

### Hiding a draft now hides the one students are given

`shownRevision` in `lib/course/content/types.ts` took the first draft written in the code. Students are given the newest. With one draft the two are the same, which is why nothing caught it until items had two. It now takes the newest.

Proof: six new tests in `build.test.ts` ("withdrawing something the code holds two drafts of"), and "is gone from every place at once when it is withdrawn" in `surfaces.db.test.ts`. Four of them fail with the fix removed and pass with it.

No student met this: the pilot has had none. A reviewer in a rehearsal could have hidden a wrong question and left it in front of a participant.

### A17 · Paid drafting has a limit, and is off

The site never calls an AI itself. An outside agent takes work from it and hands drafts back. So the site cannot see a bill. What it can do is refuse to hand out work, and count what passes through it.

- **Off unless the owner turns it on.** A job that is not a practice run needs a setting, `COURSE_DRAFT_BUDGET`, holding a limit for one job and two prices. Missing, incomplete, repeated, out of range ($0.01 to $50) or not a number, and paid drafting is off: no paid job starts, none is restarted, and no paid work is handed out. Nothing in the repository sets it. A practice run, which replays recorded drafts and uses no AI, is unaffected.
- **Every step has a cost.** Each time a draft or a check is handed in, the job records the step, which run did it, tokens in and out, and the price. The run may report its own tokens. If it doesn't, the site estimates from the size of what it sent and what came back, at four characters a token, and says the figure is an estimate.
- **A job stops at its limit.** The step that reaches the limit is recorded, every unfinished task is held with "The job reached its spending limit", nothing more is handed out, and nothing from a stopped task reaches a reviewer. Trying again is refused: a retry never tops the limit up. A job can pass its limit by one step at most, because a cost is only known when the step comes back.
- **A person can ask for less, never more.** A limit asked for when starting a job is capped at the owner's.
- **The record can be checked.** `reconcile` says whether every step has exactly one cost and whether they add up, and says so when they don't.
- **The drafting page shows it.** Under each job: what was spent of its limit, whether the figure is an estimate, and whether it stopped at the limit. A practice run's line says the prices are made up and nothing was spent. An older job says no cost was recorded. With drafting off, the page says so and offers only a practice run.

Every figure in the tests is made up. The two prices used ($3 and $15 a million tokens) are placeholders, not a quote.

| Shown by | |
|---|---|
| `budget.test.ts`, 14 tests | The setting, the cost of a step, the limit, the check of the record, and the wording on the page |
| `drafts.db.test.ts`, 8 new tests | Off until the owner sets a limit. No paid work once the limit is taken away. A practice run records one cost a step and they add up. A job over its limit stops, and nothing reaches a reviewer. One step past the limit at most. A run's own token count priced at the owner's prices. Usage that isn't two whole numbers is refused |

**What this does not do.** It does not read the provider's bill. The cost shown is the site's count of what passed through it, and an agent that makes several attempts before handing one in spends more than the site sees. The provider's own spending limit is the real ceiling. Setting one, and comparing its bill with the page after the first paid job, are the owner's steps (decision 18).

### A link tapped in a lesson is no longer lost

The lesson now writes its section into the address straight to the browser, keeping what the framework stored in the history entry (`lib/course/quiet-address.ts`, used by `LessonPosition.tsx`). The framework is not told, so it starts nothing and cancels nothing. Only the part of the address after `#` changes, which the framework does not render from.

| `race56.mjs`, next page delayed 1.5 s | Before | After |
|---|---|---|
| 390, footer link, no scrolling | Arrives | Arrives |
| 390, footer link, reader scrolls up while waiting | **Stays on the lesson** | Arrives |
| 1440, course link, no scrolling | Arrives | Arrives |
| 1440, course link, reader scrolls down while waiting | **Stays on the lesson** | Arrives |
| The address names the section being read | | Yes |
| Back returns to the lesson at that section, Forward goes on | | Yes |
| A reload opens the same section | | Yes |

10 of 10 after the fix. The lesson run (`lesson2.mjs`, 61 checks, which follows the address through every section) passes unchanged.

Two other places write the address the same way and were left: the notes search, which writes as a key is pressed and needs the framework to know, and the practice set, which writes once when a set arrives. Neither follows scrolling. A reader who taps a link and then types in the notes search before the page arrives would stay where they are.

### The regression list

Run as a guest at 390 px against the rehearsal site (`regress56.mjs`, 79 checks, all passing).

| The plan asked for | What was checked | Checks |
|---|---|---|
| No unrelated Waves fallback | The 2.1 lesson shows nothing about waves. Its flashcards link reads "All Physics flashcards (not sorted by topic)" and opens the library, not a deck or a study session. One way back, to the lesson. No way back is invented when there is no lesson, and an outside return address is ignored. Practice, the dashboard and the course page suggest no waves deck | 13 |
| History and Physics anchors | `/resources/physics#papers` and `/resources/history#papers` each land on their own past papers. History shows nothing of Physics. The lesson opens at `#motion-graphs` and `#equations`. An unknown anchor still opens the lesson | 8 |
| Signed-out navigation | Eleven pages, Home to the dashboard, open without asking for a sign-in. Both staff pages and both staff requests are refused | 16 |
| Legacy non-Physics routes | Eight pages outside the course open. Four addresses that don't exist (History as a course, a Waves chapter, an unknown lesson) are a plain 404 and never a Physics page | 13 |
| Missing deck | An unknown deck, its study page and an unknown subject say the page isn't there and offer a way on. A subject with no decks says so and shows no other subject's | 5 |
| No results | Notes search, the glossary and the library each say nothing matched. "Clear search" brings the list back | 5 |
| Server failure | A set that can't be fetched says so, and "Try again" works. A server error while an answer is checked keeps the choice and says so. A dropped connection on the second try keeps it again. No attempt is counted while it fails. The third try is marked once. The lesson reads in full with the practice server unreachable | 7, and 1 for page errors shared with the next row |
| Partial session | After one answer and a visit to Home, Practice offers the unfinished set with its place, reopens the same set, and the dashboard points back to it | 3 |
| Readable with scripts off | The lesson's sections, text and figures are in the page as sent, with words for the figures. Nothing hides the text until scripts run. Home, the course page and Notes read and link on | 8 |

With scripts off a student can read the whole lesson but cannot answer a question: practice needs scripts, and the page does not say so. That was so before and is not changed.

**Search, deep link, session and cards after publish, withdraw and restore** are the `surfaces.db.test.ts` rows in the A15 table above.

### Lesson and graph readiness

Asked for: an equivalent build, a slow connection and a low-end phone, with compiling kept apart from transfer.

What could be measured is the development build, with the compiler warmed first so that no figure includes compiling, and with the browser slowing the network and the processor. Median of five first visits, nothing cached.

| | First text | 2.1 section and its first graph in the page | Controls respond |
|---|---|---|---|
| Desktop 1440, nothing slowed | 1.2 s | 1.1 s | 1.6 s |
| Phone width, processor 4× slower | 1.3 s | 1.2 s | 3.0 s |
| Phone width, slow 4G (1.6 Mbit/s, 150 ms), processor 4× slower | 3.0 s | 2.9 s | Not meaningful (57 s) |

The page itself is 294 kB as sent, and the section and its first graph arrive in it, readable before any script runs.

**The last column is not a finding about the site.** A development build sends 9.1 MB of scripts, unminified. A production build sends a small fraction of that. But a production build keeps the pilot off, by design, so the lesson cannot be opened on one here without weakening that safeguard, and that was not done. Time to a working control on a real connection is therefore **not measured**. Nor is a physical phone: the processor figure is the browser's own slowing, which is not a phone. About a second of every row is this computer's development server answering.

### Earlier runs, repeated on this branch

| Run | Result |
|---|---|
| `evidence.mjs` (two guest profiles, 7.5.1) | 17 of 17 |
| `lesson2.mjs` (7.5.3b) | 61 of 61 |
| `journey54.mjs`, `a11y54.mjs` (7.5.4) | 80 of 80, 16 of 16 |
| `next55.mjs`, `gap55.mjs`, `later.mjs` right and wrong (7.5.5) | 43 of 43, 23 of 23, 6 of 6, 7 of 7 |
| `events56.mjs` (7.5.6a) | 29 of 29, after one correction to the script, below |
| `pnpm pilot:preflight` against the running site | Nothing failed, 27 passed, 5 to read |

`events56.mjs` first gave 28 of 29. The check "nothing typed or chosen is in the record" looks for the number the script types, 987, anywhere in the record, and this time a random set ID happened to hold those digits (`29875664-…`). The record held no answer. The check now looks for 987 as a value of its own. The site was not changed for it.

### Screenshots

| | |
|---|---|
| Flashcards opened from the lesson, with the way back | [390](phase7-5/7-5-6b-flashcards-from-lesson-390.png) |
| Past papers anchors | [Physics](phase7-5/7-5-6b-papers-anchor-physics-390.png), [History](phase7-5/7-5-6b-papers-anchor-history-390.png) |
| A deck that isn't there | [390](phase7-5/7-5-6b-missing-deck-390.png) |
| A search with no results | [390](phase7-5/7-5-6b-no-results-390.png) |
| A set that can't be fetched | [390](phase7-5/7-5-6b-set-failure-390.png) |
| A check that fails, with the answer kept | [390](phase7-5/7-5-6b-check-failure-390.png) |
| An unfinished set offered again | [390](phase7-5/7-5-6b-partial-session-390.png) |
| The lesson with scripts off | [390](phase7-5/7-5-6b-lesson-no-script-390.png) |

The Refresh button and the cost lines are on staff pages. They need a real sign-in and were not opened in a browser, so there is no picture of either.

### Automated checks after the change

| | Result |
|---|---|
| `pnpm lint` | 0 errors. 25 warnings, all there before Phase 7.5 |
| `pnpm typecheck` | 0 errors |
| `pnpm test` (website) | 1,673 passed, 435 skipped (the database tests, run below). Bot: 8 passed |
| Database suite against the local test database | 2,108 of 2,108 in 139 files |
| Secret scan on every commit | Clean |

59 new tests: `live.db.test.ts` 9, `record-cost.db.test.ts` 3, `build.test.ts` +6, `cache.test.ts` 3, `refresh-pages.test.tsx` 2, `surfaces.db.test.ts` 12, `budget.test.ts` 14, `drafts.db.test.ts` +8, `quiet-address.test.ts` 2. No existing assertion changed. One existing setup changed: `drafts.db.test.ts` now sets a made-up spending limit before each test, because a paid job no longer starts without one. Those tests hand the work in themselves and call no AI.

### Not tested

- **Staff pages in a browser.** The Refresh button, the drafting page's cost lines and the switched-off notice are covered by tests and were not seen. That needs a real staff sign-in.
- **A real drafting agent.** No agent ran, so no real token count was priced and the estimate was never compared with a real one.
- **The provider's bill.** Nothing was spent, so there is nothing to compare.
- **A production build, a real slow connection and a physical phone.** See above.
- **A hosted database.** Every count and time is from a local one.
- **The hour.** That an older record leaves search and the course page together within the hour is shown with a clock moved by hand in a test, not by waiting.
- **The older site's own refresh with the pilot off.** There is none, and none was added.
- **A lost tap on a real slow connection.** It was reproduced with the browser delaying the next page, and fixed against the same delay.

## 7.5.7 · Moderated beta protocol

Documents only. No code changed, so no test changed.

**What was written.** The [beta protocol](physics-phase-7-5-beta-protocol.md), from section 7.5.7 of the plan: rules that hold throughout, the readiness table as it stands today (two rows done, eight not), who takes part, who runs it, the check before each visit, the moderator's words for five tasks across two visits, the two written tasks, the survey, the observer sheet, when to stop, how each figure is counted and from which source, a proposed scoring guide for a teacher to change and sign, the decision rule, and empty results tables.

**What ties it to what was built.** The visit check uses the rows of `/practice/rehearsal-check` by the names they show. The figures come from the session record and `pnpm pilot:report`, with a column for what each line cannot support. Participants are guests, because sign-in has not been tried with real accounts. A return visit is a real later day, because the test clock marks a session as a test and the report leaves it out.

**What was not done, on purpose.** No student was contacted or recruited. No session was held, real or pretended. No result, quote, rating or score was written: every results cell reads "No data" and the gate reads "not attempted". No dry run by a person. The scoring guide is not signed and no teacher has seen it.

**Checks.** The names of the check page's rows, the report's eleven lines, the staff student-test page's address and the decision numbers were each read from the code or the tracker, not from memory. Every link in the file was checked to lead to a file that exists.

| | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, database suite | As at the end of 7.5.6b. Nothing they read was changed |
