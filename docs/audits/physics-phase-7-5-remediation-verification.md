# Physics 9702 · Phase 7.5 audit remediation · verification

**22 December 2026 · Hold student invitations.** *(Updated the same day after a second independent review: see "Second review" below, which is the newest part of this report.)* The engineering defects the independent verification found are corrected on one branch and tested. No teacher has reviewed anything, no student has used it, and no decision that belongs to the owner has been made. Nothing is merged or deployed. Phase 8 is not started.

This report answers the independent verification of Phase 7.5 (draft pull request [#72](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72), report `docs/audits/physics-phase-7-5-independent-audit.md` on that branch). That report and its screenshots are unchanged and none of its files is copied here. The resumable checklist is [the remediation tracker](../plans/physics-phase-7-5-remediation-progress.md).

## What to read first

- **Fixed and tested:** a guest's report no longer outlives "Remove this browser's study data"; a rehearsal is guest-only and stores no report unless asked; the internal check and the student gate are separate commands; "reviewed" no longer includes a writer's own approval; the marker no longer accepts 5.000000004 for 5; the beta report counts only listed participants, up to a real last day, and shows who never came back; a drafting job with no budget takes no work; the text cache cannot lose a request's own text.
- **Not fixed, on purpose:** lesson text, the offer to move guest work into an account, a way to retire one version, and anything in production.
- **Blocked on people:** every one of the 51 questions and five sections is still an unreviewed draft. The student gate says so and cannot be made to pass by this work.

## Second review, 22 December 2026

A second independent review read this branch at 54dbdc5. It reproduced the suites and confirmed the marking and cut-off fixes, and found the two defects below. Both were reproduced here on 54dbdc5 before anything was changed. This section records what was done about them, the engineering checks that the first hand-over had left unrun, and the one pull request that now carries the whole corrected stack to `main` as a draft. Where it disagrees with a later section of this report, this section is the newer one, and the later text is marked.

**Nothing is merged or deployed. No pull request was closed, retargeted or rewritten. No teacher has reviewed anything and no student has used it.**

### Commits in this round

| Commit | What it does |
|---|---|
| 7bcd9db | A report's receipt is written and read back before the report is sent, with a reference the browser chooses. A receipt is never dropped to make room. The site refuses a second copy of the same report, and a report that arrives after it was withdrawn |
| ca2dbb0 | `pnpm pilot:reports` lists a rehearsal's reports and deletes them by reference, for the case where no browser holds a receipt |
| c19a0b9 | A drafting job's stored budget is checked whole before work is started, resumed, handed out, retried or charged. Runs at once hold their share of the budget before they work |
| f22c2ef | The opened worked solution stays just under the header when a panel above it loads late |
| 64240f5 | A guest-only rehearsal no longer draws the sign-in service's developer panel over the page |
| c74515b | A measurement of saved-answer reads for one student with up to 50,000 answers among 100,000 others (run only when asked for) |
| 018d403 | One test follows every staff control through the staff routes to what a student is served |
| 79ca4be | A guest who opens a staff address in a guest-only rehearsal is answered by this site, and is no longer sent to the sign-in service's own sign-in page |
| 8f89864 | Two trailing blank lines removed, so `git diff --check` is clean against `main` |
| aace157 | From the critical read: work a run takes a second time, or hands in as an answer that cannot be marked, is counted. A job that can take no more work is handed to a person instead of waiting for ever |
| 71f1d47 | From the critical read: a withdrawn report that was left stored is cleared at the next withdrawal. `pilot:reports` deletes what it finds and marks a reference it cannot find |
| cdc75e5 | From the critical read: a gliding scroll to the worked solution is left to finish before its place is checked |
| 52601cc | Follow-up: paid drafting has a limit for 24 hours across all jobs, and a paid job is handed to a person when paid drafting is switched off while it runs |
| 36bce89 | Follow-up: a withdrawal is remembered for as long as the database, not for a day |

### 1. Reports and receipts

**Reproduced.** On 54dbdc5, keeping 51 receipts answered "kept" 51 times and left 50: the oldest was gone, and with it the only way to withdraw that report. And risk 6 of this report said a lost report could be removed "using the profile code written on the sheet". A report has never held a profile code.

**What changed.**

- **The receipt comes first.** The browser makes the report's reference itself, writes the receipt, reads it back, and only then sends. If the receipt cannot be written or read back, nothing is sent and the page says so. So a report the database accepted always has a receipt in the browser that sent it, whatever happens to the answer.
- **No receipt is ever dropped to make room.** Each receipt is its own entry. At 50 the next report is refused with a reason, before anything is sent. Two tabs cannot overwrite each other's receipts, because they no longer share one list. The older single list is still read and still withdrawn.
- **A lost answer keeps the receipt.** The page says it cannot tell whether the report arrived. Trying again first withdraws the unanswered one, then sends a new one, so only one is ever stored. A receipt is dropped without an answer only when the site answered that it stored nothing (400, 403, 404, 409 or 429).
- **The site refuses a second copy.** The record's key is made from the reference, so the database itself refuses a duplicate: a repeat is answered "already stored" and nothing is added.
- **Withdrawn stays withdrawn.** A withdrawal is marked before the report is deleted, so a copy that arrives late is refused, however late. The mark holds the reference and a time only. It is kept for as long as the database and goes when the rehearsal's database is reset. (At first it was deleted after 24 hours. Changed in 36bce89.)
- **Removal confirms before it clears.** "Remove this browser's study data" asks for every receipt at once (50 at a time), clears the browser only after the site has read its database back, reads the receipts again afterwards in case another tab sent one meanwhile, and keeps everything if any is left. If the receipts cannot be read at all it removes nothing and says who can.
- **Without a receipt.** `pnpm pilot:reports --db <name>` lists reference, time, section, category and whether words were typed, never the words. `--remove <reference>` and `--remove-all` delete, need `--disposable`, work only on a rehearsal database, and read back. A full reference that is not in the database is marked as withdrawn all the same, in case the report is still on its way.
- **A late copy that slipped through is cleared.** If the site stopped between storing a report that arrived after its withdrawal and deleting it, the next withdrawal of anything, or the command above, deletes it.
- **Nothing new identifies anyone.** No profile code, account, name, address or link to a study record was added to a report. The reference is random and exists only in that browser and that record.

**What still cannot be guaranteed.** If a participant's whole browser profile is deleted, or its site data is cleared outside the site, or the session was in a private window that has been closed, the receipt is gone and the report is not. The site cannot then tell whose report it is, by design. The person running the session can delete it only if they know the reference, or delete all of them. **So reports stay switched off by default, and the student gate reports a reports-on site as waiting for the owner's written decision, never as met.** If the owner turns reports on for a trial, the participant sheet should say that a report can be withdrawn from the same browser until the session's data is removed, and that after that only a whole-session deletion removes it.

**Evidence.** All with synthetic notes, on a test database or my own rehearsal database.

| Case | Result |
|---|---|
| 51 reports from one browser (`reports.db.test.ts`, `report-policy.test.ts`) | 50 stored with 50 receipts, the 51st refused as full and not sent. Removal then leaves 0 |
| Receipt cannot be written, or reads back missing | Nothing is sent |
| The database stores the report and the answer is lost | Receipt kept, page says so, retry withdraws it and stores exactly one |
| Eight copies of one report at the same moment | One stored, seven answered "already stored" |
| A report and its withdrawal racing, 40 rounds | 0 left every time |
| A report arriving after its withdrawal | Refused |
| 60 withdrawn in one request, a partial failure, the site unreachable | Confirmed gone only after a read-back. Anything not confirmed keeps its receipt |
| Two tabs, two browser profiles | Each keeps its own. One profile's removal never touches the other's report |
| Chromium, four separate profiles, site started with `--reports` | 20 of 20: receipt present when the request leaves, lost answer, refused storage, 51st refused with 50 kept, unreachable site keeps everything, retry removes, the other profile untouched, 50 receipts cleared after confirmation, no analytics and nothing outside this computer |
| `pnpm pilot:reports` | Lists without the words. Refuses to delete without `--disposable`. Deleted 1 of 1 and read back 0. A reference that was never stored is marked and said so. Refuses `ralevel_test` |
| A withdrawn report left stored, as an interrupted clean-up would leave it | Gone after the next withdrawal of a different report. The other report stays |

Screenshots: [sent](remediation75/after2-report-sent-390.jpg), [answer lost](remediation75/after2-report-unsure-390.jpg), [no receipt possible](remediation75/after2-report-no-receipt-390.jpg), [51st refused](remediation75/after2-report-full-390.jpg), [removed](remediation75/after2-removed-390.jpg).

### 2. Paid drafting budget

Drafting stayed off throughout. No request was made to any paid service: every test uses a stand-in provider.

**Reproduced.** On 54dbdc5, a job was "not closed" for a stored budget of `{}`, `{ spentMicros: 5 }`, `{ limitMicros: 5 }` and one with a limit that is not a number.

**What changed.**

- **The whole stored budget is checked**: a limit and a total that are whole, finite and not negative, rates that are positive finite numbers, entries that add up. Anything else is "damaged": the job takes no work and charges nothing, at start, resume, hand-out, retry and charge alike, and the staff page says why.
- **Runs at once hold their share first.** Each piece of work handed out sets aside the price of its largest allowed request. A run is refused when spending plus what others hold reaches the limit. So several runs can no longer each take "the last step".
- **Work that was handed out and never handed in is counted**, at the amount set aside, when its time runs out or the job is stopped or cancelled. The page marks that figure as assumed.
- **A repeat is charged once.** The same result handed in twice changes nothing.
- **Asking again is never free.** A run that asks again for a task it still holds has its first attempt counted at the amount set aside. An answer that cannot be marked is counted as a step and the task is put back. Before, both could be repeated for ever at no recorded cost. Work whose time has run out is counted the next time anyone asks for work, and is refused if it turns up later.
- **A job that can take no more work ends.** With a damaged or missing budget, or at its limit, it is handed to a person the next time work is asked for. Before, it could stay "running", and block the next job, until someone cancelled it. Two tasks whose runs never came back, near the limit, used to wait on each other for ever.
- **The owner's current limit also applies** to a job started under a higher one.

**What this is not.** It is the site's own count of what it believes it spent. It is not a ceiling at the provider. A request that costs more than the site assumed, a bug, a second deployment or a leaked key are all outside it. **Only a limit set in the provider's own account stops spending**, and that is the owner's to set (decision 18).

**Still open.**

- *(Closed in 52601cc.)* There was no limit across jobs. Now all paid jobs together have a limit for any 24 hours, counted from every paid job's own record with what is set aside for work still out. The owner sets it with a fourth part of the setting, `day=10.00`. **Without it, the day's limit is the same as one job's**, so a second paid job on the same day does not start until the first's spending is more than 24 hours old. A day's limit below one job's switches paid drafting off, as any other mistake in the setting does. A job stopped by the day's limit stays open and goes on when there is room. Two jobs on different courses asking in the same moment can pass it by one step: only one course exists today.
- A single request can cost more than the amount set aside for it, so a job can pass its limit by the excess of the steps in flight. It can no longer pass it by a whole step for each run.
- Work that never reported back is counted at the amount set aside, which may be more or less than what the provider charged.
- *(Closed in 52601cc.)* A paid job used to stay "running" if paid drafting was switched off under it. It is now handed to a person the next time work is asked for, with the work still out counted.
- None of this has run against a real provider.

**Evidence.** `budget.test.ts` (27) and `drafts.db.test.ts` (49): twelve kinds of damaged budget each take no work and charge nothing; several runs at once near a limit, repeated five times with the same result; duplicate and late results; expired, stopped and cancelled work; the owner lowering the limit; an older record with nothing set aside; a task taken again and again until the limit ends the job; an unmarkable answer counted; two lapsed tasks ending a job that used to hang; a job with a damaged or missing budget ending and no longer blocking the next; a second job refused inside 24 hours and allowed after; work handed out only while the day has room; an unreadable record counted at what it shows; a job handed over when paid drafting is switched off.

### 3. Engineering checks that had not been run

Each was attempted. Where one could not be completed, the blocker is exact.

**Analytics in a production build, with a made-up token and the network closed.** Two production builds were made in scratch copies, of this branch and of `main`, with a token that belongs to no project and every connection outside this computer refused and logged.

- Both builds finished and neither tried to reach anything outside during the build.
- The address rewrites are the same on both: `/ingest/static/…` to the analytics provider's asset host and `/ingest/…` to its European host.
- At run time a request to `/ingest/decide` made the server try the provider's host. The guard refused it and the request failed. Nothing left the computer.
- With no token at all (the worktree build below) there are no rewrites, and `/ingest/…` is 404.
- **Not shown:** that a real token delivers events, or what the provider does with them. That needs the owner's project.
- **Seen on both builds, so not from this work:** in production the layout also loads Google Analytics and a Cloudinary image whatever the analytics token is. The browser was stopped from reaching them here.

**Older pages and other subjects.** 31 addresses were opened on both production builds in Chromium at 390 wide: home, about, apply, blogs, certificates, dashboard, flashcards (subject, deck, study), the Physics course, a lesson, three legal pages, notes, past papers, practice, resources (History and Physics), scholarships, study, team, a staff address and two that do not exist. Status, final address, text and sideways scroll matched on all 31 once each was opened in a fresh profile. (In the first pass three differed: two because the crawl had already opened a History page in one profile, which adds "Recently opened", and one by the moment the footer loaded.) With the pilot off the Physics lesson is the older notes page on both. No page error on either.

**Long answer histories.** One student with 5,000, 20,000 and 50,000 saved answers, among 100,000 answers belonging to other students, on the local test database. Every read used an index. None scanned the collection.

| Answers | Saving one | The notebook | Which were seen | The whole record (benchmark only) |
|---:|---|---|---|---|
| 5,000 | 790 records looked at, 6.6 ms (14.2) | 10,397, 16.5 ms (28.2) | 5,001, 4.2 ms (4.9) | 5,001, 6.1 ms (8.8), 1.5 MB |
| 20,000 | 3,146, 19.1 ms (22.3) | 41,575, 30.2 ms (34.8) | 20,001, 21.7 ms (22.7) | 20,001, 23.4 ms (24.0), 6.1 MB |
| 50,000 | 7,850, 37.9 ms (39.7) | 103,927, 54.9 ms (56.3) | 50,001, 56.2 ms (63.6) | 50,001, 72.4 ms (79.8), 15.3 MB |

Times are the middle of repeated runs, with the slow tenth in brackets. They are from one laptop and an in-memory database, so they show the shape and not production speed. The shape: every read grows with that student's own history and not with other students', and the counts of which questions were seen look at every one of that student's answers. *(Corrected after the hand-over: this said three of the four "read the whole history". The last column is a read only this benchmark makes. The site itself reads answers only for the ideas a student has missed, and the "seen" count returns one line for each question, at most 51, though the database looks at every answer to make it.)* That is acceptable for a pilot of a few hundred answers each. Making it cheap needs an index that includes the question, or a small running summary for each student. Either changes the production database, so neither was done here: it needs the owner's go-ahead (decision 19, now with numbers). Run it again with `RUN_SCALE=1` and `record-scale.db.test.ts`.

**A warm cache across two server processes.** Two production servers were started from one build on one database, with the shared Redis cache off, and an older topic record's title was changed in the database.

| Step | Server A | Server B |
|---|---|---|
| Record changed, nothing refreshed | Old title | Old title |
| Refresh sent to A | New title on the next request | **Old title**, still after 30 seconds |
| B restarted | New | New |
| Second change, refresh sent to B only | **Old** | New |
| Refresh sent to A as well | New | New |

So a refresh is immediate in the process that receives it and does not reach another. The deployment file in this repository runs one container with one server process, where that is enough. **If the site is ever run as more than one process, "Refresh student pages" will update only the one that answered**, and the others keep the old copy for up to an hour. Not fixed here: it needs a shared cache for page data, which is a change to every subject. The refresh was sent through a copy of the staff route's own two lines without its sign-in check, in the scratch build only, because no staff account was used. Reviewed lessons and questions are not affected: they are read on every request.

**The opened worked solution on a phone.** The first report's 310 px was reproduced exactly by letting a 214 px panel load above the answers after the page had scrolled (96 + 214). The row is now put back under the header when that happens, and stops as soon as the reader scrolls, taps or types. Chromium, at 390×844, 390×667, 320×568, 360×640 and 1440×900, with and without the late panel: the row's top is 96 px, the header ends at 73 px, nothing covers it and focus is on it ([390×667](remediation75/after2-solution-390.jpg)). The same with a gliding scroll allowed. `keep-in-view.test.ts` (5).

**Guest-only mode and the edge of accounts.** New tests drive the proxy itself (`src/__tests__/proxy.test.ts`, 7), with the sign-in service replaced by a stand-in that only records whether a sign-in was demanded. Then the same in Chromium against a guest-only rehearsal.

- **A defect was found this way and fixed (79ca4be).** In a guest-only rehearsal, a guest who opened `/admin…` or `/tasks` was sent to the sign-in service's own sign-in page on its own address, which this site's closed sign-in pages do not cover. A participant could have typed an email there. Now the site answers 403 itself, and a rehearsal always points sign-in at this site's own pages. In Chromium afterwards: `/admin`, a staff page, `/tasks`, `/sign-in`, `/sign-up` and `/study` all end on this site with the closed message, three staff requests answer 403, and no page outside this computer was asked for.
- While finding it, the test browser loaded that outside sign-in page twice. Nothing was typed or sent and no account was made.
- Sign-in is closed only for a local rehearsal on a rehearsal database started guest-only. Eight other settings were tried, production among them, and none closes it.
- A browser that was already signed in before a guest-only rehearsal began is still checked in the ordinary way.
- As a guest, every learner and staff request was sent with an empty body: none changed any count in the database.
- **Not shown:** anything about a signed-in person. See the blocker below.

**Staff review and publication.** The existing tests were run (`workflow.test.ts`, `content.db.test.ts`, `live.db.test.ts`, `staff-routes.db.test.ts`, `coverage.test.ts`, `surfaces.db.test.ts`), and one was added that follows a single question through the staff routes and checks, after every step, what a student is served: first draft, approved, an edit waiting (students keep the approved text), a stale page refused, sent back, sent again and approved (both versions findable), hidden by a writer (withdrawn at once), a writer's "show" refused, a restore of something hidden refused, shown by a reviewer, restored as a new version, with every step in the record. It passed without a change to the code.

### Still not verified, and the exact blocker

| Not verified | Why |
|---|---|
| Anything a signed-in person sees: staff pages in a browser, the offer to move guest work into an account, two accounts on one device | No account was used, and none may be made up. The sign-in service was never imitated in a browser. Its behaviour cannot be shown without the owner's test accounts |
| A production build opened in a browser with the placeholder key the repository's workflow uses | That key is a development-style key for a made-up address. With it, every page request from a browser is redirected to that address, which does not exist. The page comparison above therefore used a production-style placeholder instead. `curl` and the build itself were unaffected |
| Events arriving at the analytics provider | Needs a real project token. Decisions 1 to 3 |
| A real phone, the phone's own zoom and keyboard, a screen reader | No device. Chromium at phone sizes only |
| A12's layout judgment, A13 on a phone, A19's every paper filter | Not re-run beyond what is above |
| Refresh across processes, as a fix | Measured, not fixed. See above |

### 4. One draft pull request for the whole corrected stack

[#74](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/74), `integration/physics-7-5-corrected` into `main`, **draft**. It is a new branch name on the same commits as this branch. No existing branch or pull request was changed to make it.

- **Ancestry.** `main` (b8d2f38) is the merge base and has not moved. 90 commits at cdc75e5, in one line, no merge commits. Every one of the nine stack branches (#62 to #71) is an ancestor, so nothing was copied or replayed. #72 is a separate branch and is untouched: none of its files is here.
- **Conflicts.** None: GitHub reports it mergeable.
- **What it changes.** 329 files at cdc75e5, about +17,800 and −670 lines, all for the Physics pilot: `apps/website/src`, `scripts`, `docs`, the Next configuration, and six `pilot:` commands in the root `package.json`. The lockfile and the website's own `package.json` are unchanged.
- **What it triggers.** The repository's checks run for pull requests into `main`: typecheck, typecheck on Windows, the website image build (built, never pushed), and the secret scan. The deploy workflows run only on a push to `main`. There are no preview deployments. So opening it deployed nothing.
- **Result.** All four passed on c19a0b9, 79ca4be, 8f89864, cdc75e5 and 36bce89, the last commit that changes code.
- **Not done:** it is not marked ready, not merged, and has no auto-merge. #62 to #71 and #73 are still open as they were. If #74 is the one that lands, the others would be closed by the owner afterwards. That is not done here.

### Checks at the end

On cdc75e5, with the four rows on lint, typecheck and the two test runs repeated on 36bce89, the last commit that changes code.

| Check | Result |
|---|---|
| `pnpm lint` | 0 errors, 25 warnings (the same 25 as before any change) |
| `pnpm typecheck` | Clean. (One run failed inside files Next generates under `.next/dev/types`, cut short when the rehearsal server was stopped. With those deleted and regenerated it is clean. No source file was involved) |
| `pnpm test` | 1,849 passed, 488 skipped (they need a database), 149 files |
| Database suite, on the local test database | 2,336 passed, 1 skipped (the scale measurement, run separately), 149 files |
| Production build of this worktree, pilot off, no analytics token, network closed (at 79ca4be, and by the repository's image build on every push) | Built. No rewrites. Nothing tried to leave. Started: `/ingest/…`, `/practice/rehearsal-check`, the rehearsal route and a posted report are 404, `/`, `/resources` and `/sign-in` are 200, a staff request is redirected to sign-in |
| `pnpm pilot:preflight --url` on a fresh guest-only rehearsal (at 8f89864) | Nothing failed. 30 passed, 5 to read |
| `pnpm pilot:preflight --students --manifest` (at 8f89864) | **Exit 1, as it must.** Blocked: sections, questions and syllabus points are unreviewed. Six rows that only people can confirm. Version digest 36e9472c92a91a3a, unchanged |
| Chromium, default rehearsal, 390, 1440 and 320 | 17 of 17 |
| Chromium, the opened solution, five sizes, with and without a late panel, with reduced motion and with a gliding scroll | 8 of 8, four times |
| Chromium, guest at closed and staff addresses | 10 of 10 |
| Chromium, reports on, four profiles | 20 of 20 |
| `git diff --check` against `main` | Clean |
| The repository's checks on #74 | All four passed |

### A critical read of this round's own changes

A separate reviewer with no part in writing them read the code of this round at 8f89864, looking for a way to lose a receipt, to spend past a limit, or to close sign-in anywhere but a rehearsal. It found no way to send a report without a receipt, to drop a receipt for a report the site may hold, to clear a browser without the site's confirmation, to tie a report to a person, to charge or hand out work on a damaged budget, or to close sign-in outside a local rehearsal. It found seven defects, none in those guarantees:

| # | Found | Severity | Outcome |
|---|---|---|---|
| 1 | A run whose answer was refused could take the same task again and again, each time paying the provider, with nothing counted | Medium | Fixed (aace157), with tests |
| 2 | Two tasks whose runs never came back, near the limit, each waited on the other, so the job hung and blocked the next | Low to medium | Fixed (aace157), with a test |
| 3 | A job that could take no more work stayed "running" | Low | Fixed for a damaged, missing or spent budget (aace157), and when paid drafting is switched off mid-job (52601cc) |
| 4 | A report that arrived after its withdrawal could stay stored if the site stopped before clearing it | Low | Clearing is retried and read back, and the next withdrawal clears any left (71f1d47) |
| 5 | `pilot:reports --remove` refused the whole request if one reference had never been stored, which is exactly what the browser can hand over | Low | Fixed (71f1d47) |
| 6 | A withdrawal is forgotten after 24 hours | Low | Fixed (36bce89): it is kept for as long as the database |
| 7 | The first check of the solution's place could cut a gliding scroll short | Low | Fixed (cdc75e5) |

### Ready to merge is not ready for students

- **To merge, as an engineering matter:** the checks above pass, the pilot is off unless switched on for a local rehearsal, and with it off the 31 pages compared read the same as on `main`. What is known and open is listed in this section. Whether to merge is the owner's decision and nothing here makes it.
- **For students: no.** Nothing in this round moved that. Every section and question is still an unreviewed draft, the marking policy and rubrics are unsigned, consent and retention are undecided, and nobody outside the build has run the protocol. The student gate says the same, and cannot be made to pass by code.

## Scope

- Base: `feat/physics-7-5-7-beta-protocol` at [3fb4c7e](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/commit/3fb4c7eab7612cd5aaf8f3ccd983f2745fea26c0) (pull request #71). `main` was b8d2f38 and #72 was a41bf93 when this work started. None of those moved during it.
- Branch `fix/physics-7-5-audit-remediation`, 71 files changed against the base (about +2,600 and −200 lines with these two documents and ten screenshots). After the second review: 97 files, about +4,900 and −250 at cdc75e5.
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

*(This is the list as it stood at the first hand-over. The second review, above, attempted each engineering item on it. What is still open is in "Still not verified, and the exact blocker".)*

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
| A13 | **Unverified** here | Still: needs an exhausted reserve on a real phone |
| A14 | **Fixed** (race). **Measured** (scale, second review) | 50,000 answers for one student among 100,000 others: every read uses an index, slowest 80 ms. The whole-history reads grow with the history (15 MB at 50,000) |
| A15 | **Mitigated**. **Measured** (second review) | The staff refresh still clears the shared curriculum tag, and reaches only the server process that receives it. Production runs one |
| A16 | **Confirmed pass**, not re-run | — |
| A17 | **Fixed** (unbudgeted and damaged budgets, runs at once). **Human** (enabling) | Second review: a stored budget is checked whole, and runs at once hold their share before working. The site's count is not a limit at the provider. Keep off |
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
| The browser profile | Answers, reading place, notebook, session record, profile code, report receipts | Yes | "Remove this browser's study data" on the rehearsal check. Deleting the profile also empties it, but withdraws no report |
| Rehearsal database, reports | The section or question, a category and the free text. No name, account or profile code | **No** (only with `--reports`) | Withdraw on the receipt, or the removal button, which withdraws first and confirms. Without a receipt: `pnpm pilot:reports --remove <reference>` or `--remove-all`, by the person running the session |
| Rehearsal database, withdrawal marks | The reference of each withdrawn report, so one that arrives late is refused. Nothing else | Only with `--reports` | With the database, when the rehearsal is reset. Not before, so that a late copy is always refused |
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
6. **Reports in `--reports` mode** depend on the receipt in the browser. *(Corrected in the second review. This said a report whose receipt was lost could be removed "using the profile code written on the sheet". That was false: a report holds no profile code, name or account, on purpose, so nothing ties it to a person.)* If the profile is deleted or the browser's data is cleared outside the site, the receipt is gone and the report stays. The person running the session can then only list every report by its reference, time, section and category with `pnpm pilot:reports`, and delete by reference or delete them all. They cannot tell whose a report is. That is why reports stay off by default and the student gate never treats a reports-on site as settled.
7. **Overshoot** by concurrent paid jobs near a limit. *(Second review: closed for the number of steps. See below for what is still open.)*
8. **One layout number.** *(Second review: found and fixed. The 310 was 96 plus a 214 px panel that loaded above the answers after the scroll. The row now stays 96 px from the top, just under the 73 px header, at five screen sizes.)*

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

1. Read this report, starting with "Second review", and the draft pull requests. Decide what lands: [#74](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/74) is the whole corrected stack as one pull request into `main` with the repository's checks passing. The alternative is #62 to #71 and then #73, in order. Either way the pilot stays off in production.
2. Name the reviewing teacher (decision 9) and send them the [teacher pack](physics-phase-7-5-teacher-review.md) with the version list from `pnpm --silent pilot:manifest --db <name>`.
3. Decide consent, guardian permission, retention dates and who carries out removals (decisions 2, 5, 15). A draft removal checklist and a draft of what a participant is told are in the [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md). Consent wording itself is not drafted.
4. Decide whether Clerk's contact and panel are acceptable in a guest trial (decision 6).
5. Decide whether reports are on in the trial. Off is the default and the recommendation: a report cannot be tied to a person, so once a participant's browser data is gone it can only be deleted with every other report.
6. Run the removal drill yourself once, in `--reports` mode, following the [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md), including `pnpm pilot:reports` for a report whose receipt is lost.
7. Have two colleagues who did not build it run the protocol unaided, in clean profiles.
8. Only for account use: sign in with two test accounts while engineering observes (decisions 12, 13).
9. Only for a phone wave: a real phone, supervised (decision 4).
10. Leave paid drafting off (decision 18). Before it is ever on, set a spending limit in the provider's own account: the site's count is not one. Do not start Phase 8.

## Checklist for the teacher

1. Check the version list's digest against the one on the pack before starting.
2. Review the five sections and 51 questions at exactly those versions, including explanations and distractors.
3. Answer the seven marking questions against the table of 22 worked answers, including the ten-figure limit, one-figure answers, capital-letter units and the value of g.
4. Accept, change or reject the drafted separate example for 2.1.5 and the wording for 2.1.8.
5. Sign both written rubrics, and agree to score unaided written work before steps are revealed.
6. Say whether a student may finish an old set under the old version (question 7).
7. Record approval in the staff pages yourself. Nobody else may do it for you, and none has been recorded.
