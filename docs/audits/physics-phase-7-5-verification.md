# Physics 9702 Phase 7.5 · verification report

What was checked, how, and what the result was. One section per phase, added as each is done. Nothing here is a student result or a teacher's approval: there have been none.

Base: main at b8d2f38. Checks were run on 22 December 2026 on one computer (macOS, Node 24.18), against local Docker services only. Browsers were headless Chromium at set window sizes. **No physical phone or tablet was used.**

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
