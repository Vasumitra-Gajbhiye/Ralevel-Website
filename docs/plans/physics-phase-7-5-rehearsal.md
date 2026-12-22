# Physics 9702 · running a private rehearsal

Phase 7.5.1. This is how to run the 2.1 pilot on one computer for internal QA, a teacher review or a supervised session, with a known set of records and nothing reported anywhere. It replaces the "How to run the test" start-up steps in the [Phase 7 handoff](physics-9702-kinematics.md). Evidence that it works is in the [verification report](../audits/physics-phase-7-5-verification.md).

**It does not authorise a student session.** The lesson and all 51 questions are still unreviewed drafts, and the decisions in "Decide before recruiting" below are the owner's and are not made.

## Commands

From the repository root, with the local Docker services up (`pnpm db:up`):

```
pnpm pilot:seed --db ralevel_pilot --disposable --reset   # build the records from nothing
pnpm pilot:preflight --db ralevel_pilot                   # read-only: is everything in place?
pnpm pilot:dev --db ralevel_pilot                         # preflight, then the site on http://localhost:3217
pnpm pilot:preflight --db ralevel_pilot --url http://localhost:3217   # also checks the running site
pnpm pilot:report <record.json> [<record.json> …]         # the session's figures, from downloaded records
```

Then, in each participant's own browser profile, open `http://localhost:3217/practice/rehearsal-check` **first**, before any other page.

- The database is always the in-memory test service on this computer, `127.0.0.1:27028`, and its name must be `ralevel_pilot` or `ralevel_pilot_<label>`. The commands never read a database address from the environment or an env file, so they cannot reach the development or production database. `ralevel_dev`, `ralevel_test` and anything else are refused.
- `--disposable` is required to write. `--reset` empties that one database first. Without `--reset` a second seed changes nothing.
- `pilot:dev` refuses to start if the preflight fails, clears the page cache so nothing remembered from another database is shown, turns the shared Redis cache off, and listens on `localhost` only.
- A failed preflight names what is missing and the command that puts it back. It never opens an empty course silently.
- With the pilot switch off, `pnpm pilot:preflight --db ralevel_pilot --url <site> --expect-off` checks that the site serves only its ordinary pages.

Seed before starting the site. The site remembers older topic records for an hour (a day before Phase 7.5.6b), so records added after it started may not show at once. Restart it with `pnpm pilot:dev`, or have a signed-in member of course staff press "Refresh student pages now" at the foot of the course review page. Lessons and questions reviewed in the site show at once and need neither.

## What the fixture holds

Fixture version 3 (the questions gained a revision in 7.5.2, and the lesson one in 7.5.3b). Nothing is copied from the development or production database.

| Records | What | Why |
|---|---|---|
| 2 topics | 2.1 at its fixed address, with placeholder older notes, and 1.1 as an older neighbour | The course lists a lesson only when a published topic record matches its address (audit A04) |
| 7 glossary entries | The words the lesson links to | Their links would otherwise show nothing |
| 2 library rows | Physics (9702 syllabus and two paper links to Cambridge's own site) and History | Search and the papers link |
| 1 flashcard deck | "Wave basics", three cards. No Kinematics deck | The missing-deck case must stay honest |
| 2 accounts | "Synthetic student A" and "B", at addresses ending `@rehearsal.invalid` | Two histories to check accounts stay separate |

The lesson's five sections and 51 questions come from the code, at their latest revision. The two students' answers are saved through the same code that saves a real signed-in student's work, so they are marked and followed up by the real rules. A ends with three ideas to check again, B with one cleared on a later day. Nobody can sign in as them: they exist only as database records, for checks and tests.

## What leaves the computer

Measured with two browser profiles on each of two clean starts (435 and 439 requests):

- **Analytics: nothing.** No request to PostHog, Google Analytics or Vercel. The site's own `/ingest` address answers 404. The server had connections only to the local test database.
- **The sign-in provider (Clerk, development instance): its scripts and session set-up.** The site loads Clerk on every page, signed in or not. Clerk's development instance is told the address of the first page a browser profile opens. Opened as instructed, that is `/practice/rehearsal-check` and nothing else. It is sent no answer, name, email address or database name. Clerk also sees the computer's network address, as any website does.
- **If someone signs in**, Clerk's development instance holds that email address. Use only the team's own test accounts. A participant never signs in during a guest session.

Removing Clerk from the rehearsal would mean weakening sign-in, so it is left as it is and recorded as a known limit.

## Access

- Only this computer can open the site. `pilot:dev` listens on `localhost`, and other devices on the network are refused.
- **A phone on the same Wi-Fi is not provided for.** The Phase 7 handoff's `-H 0.0.0.0` step is withdrawn: it exposed the development server to the whole network, and Next now also refuses other devices unless `PILOT_ALLOW_LAN=1` is set. Using a participant's phone needs the owner's approval and an isolated network arranged for it. Until then, hold the phone cohort or use a supervised device at the computer.
- Never publish the development server, tunnel it, or share its keys.

## Where a participant's work is kept

| What | Where | Who can read it |
|---|---|---|
| A guest's answers, sets, reading place, saved sections | That browser profile only (`ralevel.*` entries in the site's storage) | Whoever uses that profile |
| A signed-in test account's work | The rehearsal database, plus a copy and any unsent changes in that browser profile | The account, and anyone with the computer |
| Observation notes typed into the student-test page | The rehearsal database | Staff accounts in that database |
| A signed-in test account's email | Clerk's development instance | The owner, in Clerk's dashboard |
| The profile code | That browser profile only. Random, never sent | Whoever reads the screen |
| The session record (below) | That browser profile only, until the observer downloads it. Never sent | Whoever uses that profile. After a download, whoever holds the file |

Guest work never reaches the database: after the browser runs it still held only the two synthetic accounts and their nine answers.

Use one browser profile per participant, and the same one for their return visit. Write the profile code on the session sheet against the participant's number, never their name. Two participants showing the same code share a profile and would see each other's work.

## The session record

Phase 7.5.6. A rehearsal build keeps a record of what happened in each browser profile, so that the session's figures can be counted afterwards instead of guessed. It is the only measurement there is: nothing is reported to any analytics service from a rehearsal.

- **What it holds.** One line for each thing that happened: a lesson opened, a lesson marked read or unmarked, a set started (and from where) and finished, each answer as right or wrong with its idea ("signed-area"), whether the hint was used, whether the question was new, an idea coming due, an idea cleared, a suggestion shown or followed, and seconds of use on lesson and question pages. Each line has the profile code, a random ID for the visit, the local day and time, and "guest" or "account".
- **What it never holds.** What was typed or chosen, a question's or a lesson's words, a name, an email address, an account ID, or a page address. No field is longer than 40 characters. The full list of fields is in the [verification report](../audits/physics-phase-7-5-verification.md), section 7.5.6.
- **Where it is.** In that browser profile's own storage, beside the participant's answers. It is sent nowhere. With the pilot off, or on the live site, it is not kept at all.
- **Getting it out.** With the participant's agreement, open `/practice/rehearsal-check` in their profile at the end of each visit and choose **Download the session record**. The file is named with the profile code (`rehearsal-record-ABCD-2345.json`). Keep it with the session sheet, under the participant's number. After the return visit, download again: the new file holds both visits and replaces the old one.
- **Counting.** `pnpm pilot:report <files>` reads the downloaded files and prints each figure with what it is out of. It opens no database and sends nothing. Add `--through YYYY-MM-DD` with the last day of the study, or anyone whose seven days are not over is left out of the seven-day figure. A file given twice is counted once.
- **Test sessions are kept apart.** A browser with no profile code, or with the test clock on, is recorded as a test session, and `pilot:report` leaves it out unless asked with `--stream qa`. So open the check page first (it gives the browser its code), and never move the test clock in a participant's session.
- **Time in use** counts only while the page is visible and focused, and stops 30 seconds after the last key, tap, scroll or pointer movement. A student reading a long worked example without touching anything for more than 30 seconds is under-counted. The observer's stopwatch is the check on it. Both numbers, 30 seconds and the 15-second count, are choices made for this trial and not findings.
- **It is not evidence of learning by itself.** It says an idea was cleared by a new question on a later day. It cannot say whether the student could explain it. That is what the observer and the teacher-scored written tasks are for.

## Removing a participant, and checking it is gone

1. **Browser.** Open `/practice/rehearsal-check` in their profile and choose **Remove this browser's study data**. It deletes every `ralevel.*` entry, including an account's local copy, unsent changes and the session record, and keeps only the profile code. Check that "No earlier work" now reads **Ready**. Deleting the whole browser profile does the same and removes the code too.
2. **Database.** Guest sessions leave nothing there. If a test account was used, run `pnpm pilot:seed --db ralevel_pilot --disposable --reset`, then `pnpm pilot:preflight --db ralevel_pilot` and check "No other accounts" reads "Only the two synthetic students". Restarting the test service (`pnpm db:down`, `pnpm db:up`) also wipes it: it holds nothing on disk.
3. **Sign-in provider.** If a test account was created for the session, the owner deletes it in Clerk's development dashboard. Nothing in this repository can do or check that.
4. **Downloaded session records.** Delete the participant's `rehearsal-record-<code>.json` files wherever they were saved. Nothing in this repository knows where that is.
5. **Paper and recordings.** Session sheets and any recording are outside the site. They need their own rule (below).

## Decide before recruiting

These are the owner's decisions. Nothing here makes them, and no student is to be contacted until they are made. Suggestions are marked as such.

| Decision | Suggested starting point |
|---|---|
| Consent wording, and guardian permission for under-18s | Through the team's normal process. Not drafted here |
| Whether participants are guests only | Guests only. No participant email reaches Clerk or the database |
| Who may remove a participant's work | The person running the session, on request and at the end of the last visit. The owner for anything in Clerk |
| How long a browser profile is kept | Until the return visit, and no longer than 14 days after the first session |
| Session sheets and recordings | Participant numbers only. No recording unless consent covers it |
| The session record | Say in the consent wording that the browser keeps a record of pages opened and of right and wrong answers, with no answers and no name in it, and that it is downloaded only if they agree. Keep the files as long as the session sheets and no longer |
| A phone on the local network | Not until an isolated network is arranged and approved |

## Needs separate permission

- Any index creation, migration or clean-up on the development or production database. This phase does none. The seed builds indexes only inside the disposable database it creates.
- A staff account in the rehearsal database, so the student-test page can be opened. `pnpm dev:grant-role` only works on `ralevel_dev`. It needs a real sign-in with a team test account.
- Changing what production reports about people (see the open decisions in the [progress tracker](physics-phase-7-5-progress.md)).
- Turning on paid AI drafting. It stays off: nothing here sets `COURSE_DRAFT_BUDGET`, and without it the site starts no paid job and hands out no paid work. A practice run still works and spends nothing.
