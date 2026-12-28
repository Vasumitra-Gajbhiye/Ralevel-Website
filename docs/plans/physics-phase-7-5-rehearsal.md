# Physics 9702 · running a private rehearsal

Phase 7.5.1. This is how to run the 2.1 pilot on one computer for internal QA, a teacher review or a supervised session, with a known set of records and nothing reported anywhere. It replaces the "How to run the test" start-up steps in the [Phase 7 handoff](physics-9702-kinematics.md). Evidence that it works is in the [verification report](../audits/physics-phase-7-5-verification.md).

**It does not authorise a student session.** The lesson and all 51 questions are still unreviewed drafts, and the decisions in "Decide before recruiting" below are the owner's and are not made.

## Corrections of 22 December 2026

An [independent audit](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72) (`docs/audits/physics-phase-7-5-independent-audit.md` on that pull request) found parts of this guide wrong or unsafe. The corrections are made below, in place, and listed here so that anyone who followed the earlier text knows what changed. The evidence is in the [remediation report](../audits/physics-phase-7-5-remediation-verification.md).

| The guide said | What was true | Now |
|---|---|---|
| "Guest work never reaches the database" | A guest's "Report an issue" was stored in the rehearsal database, with whatever they typed, and "Remove this browser's study data" left it there | `pilot:dev` stores no report unless started with `--reports`. If it is, the browser keeps a receipt and the removal button withdraws the reports first |
| To remove a participant, reset the database | A reset removes every participant, every approval and every staff note in that database | A reset is only for ending a whole rehearsal. One participant is removed by the steps below |
| A browser with a code and the clock unmoved is a participant | Staff trying the site in such a browser were counted as participants | `pilot:report` counts only the codes given with `--participants` |
| `--through` is the last day of the study | It only decided who was left out of the seven-day figure. Later events were still counted | It is the last day counted, in every figure |
| No field is longer than 40 characters | True of an event's own fields. An event's ID could carry a longer identifier | No part of an ID is longer than 40 characters either |
| Sign-in is left to the session runner | Nothing stopped a participant signing in | `pilot:dev` closes the sign-in pages unless started with `--accounts`, and the check page says Stop for a signed-in browser |

## Changes of 23 December 2026

- The lesson now served is revision 3 in four sections and revision 2 in Motion in two directions. `p21-train-sign` is at revision 2. A version list saved before this will not match, and should not.
- `pilot:manifest` also lists the **smaller steps**, so it has 58 lines: 5 sections, 51 questions and 2 smaller steps. `pilot:preflight` names any that are unreviewed, and `--students` is blocked by them.
- A draft lesson says "Draft. Not yet checked by a Physics reviewer." under its title.
- What changed for students, and what is still open, is in the [progress page](physics-student-experience-progress.md).

## Commands

From the repository root, with the local Docker services up (`pnpm db:up`):

```
pnpm pilot:seed --db ralevel_pilot --disposable --reset   # build the records from nothing
pnpm pilot:preflight --db ralevel_pilot                   # read-only: is everything in place?
pnpm pilot:dev --db ralevel_pilot                         # preflight, then the site on http://localhost:3217
pnpm pilot:preflight --db ralevel_pilot --url http://localhost:3217   # also checks the running site
pnpm pilot:report <record.json> [<record.json> …] --participants ABCD-2345,EFGH-6789   # the session's figures
pnpm pilot:manifest --db ralevel_pilot                    # which version of each section and question is served
pnpm pilot:reports --db ralevel_pilot                     # the reports it holds, without the words typed (--remove needs --disposable)
pnpm pilot:preflight --db ralevel_pilot --url http://localhost:3217 --students   # the gate for a session with students
```

Then, in each participant's own browser profile, open `http://localhost:3217/practice/rehearsal-check` **first**, before any other page.

- The database is always the in-memory test service on this computer, `127.0.0.1:27028`, and its name must be `ralevel_pilot` or `ralevel_pilot_<label>`. The commands never read a database address from the environment or an env file, so they cannot reach the development or production database. `ralevel_dev`, `ralevel_test` and anything else are refused.
- `--disposable` is required to write. `--reset` empties that one database first. Without `--reset` a second seed changes nothing.
- `pilot:dev` refuses to start if the preflight fails, clears the page cache so nothing remembered from another database is shown, turns the shared Redis cache off, and listens on `localhost` only.
- A failed preflight names what is missing and the command that puts it back. It never opens an empty course silently.
- `pilot:dev` starts **guest-only and with "Report an issue" storing nothing**. `--accounts` opens sign-in, for staff's own test accounts. `--reports` lets reports be stored, each with a receipt in the sender's browser. Neither is for a participant's session unless the owner has decided so in writing.
- `pnpm pilot:reports --db <name>` lists the reports a rehearsal database holds: reference, time, section, category and whether words were typed, never the words themselves. `--remove <reference>` (repeatable) and `--remove-all` delete and read back, and need `--disposable`. It is for a report whose receipt is lost. Nothing in a report says who sent it, so it cannot find "this participant's" reports. (Added 22 December 2026, second review.)
- `pilot:preflight` without `--students` is the **internal QA check**. It passes on unreviewed drafts, because trying the lesson internally is what it is for. `--students` adds a separate gate that is blocked by any unapproved section or question, any open report and any answer marked against a replaced version. It **never exits 0**: 1 means something the site can see is not in place, 2 means only people's evidence is left (a named teacher's review, the owner's consent and retention decisions, a signed protocol). No account, role, flag or file is read as that evidence.
- **The test service keeps nothing on disk.** Restarting it (`pnpm db:down`, `pnpm db:up`, or a restart of Docker or the computer) loses every approval, review note, report and test account made in the site. `pnpm --silent pilot:manifest --db <name> > versions.json` writes a list of exactly which version of each section and question is served, with a fingerprint of its text and marking. `pnpm pilot:preflight --db <name> --manifest versions.json` fails if anything served has changed since. The list names versions only. It holds no approval, and nothing reads it as one. A reviewer signs for a digest from it, on paper or in the teacher review record.
- With the pilot switch off, `pnpm pilot:preflight --db ralevel_pilot --url <site> --expect-off` checks that the site serves only its ordinary pages.

Seed before starting the site. The site remembers older topic records for an hour (a day before Phase 7.5.6b), so records added after it started may not show at once. Restart it with `pnpm pilot:dev`, or have a signed-in member of course staff press "Refresh student pages now" at the foot of the course review page. Lessons and questions reviewed in the site show within about five minutes and need neither.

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
| A "Report an issue" report, if the site was started with `--reports` | The rehearsal database: the section or question, the category and whatever was typed. No name, no profile code | Staff accounts in that database, on the staff reports page |
| The receipt for each report sent | That browser profile only, one entry for each report (`ralevel.reportReceipt.<reference>`): the report's reference, the section and the time. Never what was typed. It is written before the report is sent, and a browser holds at most 50: the next report is refused, never an older receipt dropped | Whoever uses that profile |
| A mark for each withdrawn report, if the site was started with `--reports` | The rehearsal database: the reference only, so a copy that arrives late is refused. Kept until the database is reset | Nobody: no page shows it |
| The session record (below) | That browser profile only, until the observer downloads it. Never sent | Whoever uses that profile. After a download, whoever holds the file |

A guest's answers, sets and reading never reach the database. **One thing a guest does can: "Report an issue".** That is why it stores nothing unless the site is started with `--reports`. (Corrected 22 December 2026. This paragraph used to say guest work never reaches the database.)

Other places a session leaves something: the terminal running `pilot:dev` prints each page address and status (no answer, no typed text), Next's own page cache under `apps/website/.next` (lesson pages, no participant data), and Clerk's development instance (see "What leaves the computer"). Nothing is reported to an analytics service.

Use one browser profile per participant, and the same one for their return visit. Write the profile code on the session sheet against the participant's number, never their name. Two participants showing the same code share a profile and would see each other's work.

## The session record

Phase 7.5.6. A rehearsal build keeps a record of what happened in each browser profile, so that the session's figures can be counted afterwards instead of guessed. It is the only measurement there is: nothing is reported to any analytics service from a rehearsal.

- **What it holds.** One line for each thing that happened: a lesson opened, a page or a lesson ticked off or unticked, a set started (and from where) and finished, each answer as right or wrong with its idea ("signed-area"), whether the hint was used, whether the question was new, an idea coming due, an idea cleared, a suggestion shown or followed, and seconds of use on lesson and question pages. Each line has the profile code, a random ID for the visit, the local day and time, and "guest" or "account".
- **What it never holds.** What was typed or chosen, a question's or a lesson's words, a name, an email address, an account ID, or a page address. No field, and no part of an event's ID, is longer than 40 characters: anything longer is kept only as a short code of itself. The full list of fields is in the [verification report](../audits/physics-phase-7-5-verification.md), section 7.5.6.
- **Where it is.** In that browser profile's own storage, beside the participant's answers. It is sent nowhere. With the pilot off, or on the live site, it is not kept at all.
- **Getting it out.** With the participant's agreement, open `/practice/rehearsal-check` in their profile at the end of each visit and choose **Download the session record**. The file is named with the profile code (`rehearsal-record-ABCD-2345.json`). Keep it with the session sheet, under the participant's number. After the return visit, download again: the new file holds both visits and replaces the old one.
- **Counting.** `pnpm pilot:report <files> --participants <codes>` reads the downloaded files and prints each figure with what it is out of. It opens no database and sends nothing. A file given twice is counted once.
- **Who is a participant.** Only the profile codes given with `--participants`, copied from the consented session sheets. A code and an unmoved clock do not make a browser a participant's: staff trying the site look the same. Without `--participants` the command refuses, unless `--stream all` or `--stream qa` is given to check the instruments, and that output says it is not a finding. Keep the list of codes with the session sheets, outside this repository.
- **The last day.** `--through YYYY-MM-DD` is the last day counted, in the days the participants' own browsers recorded. Nothing after it is counted in any figure, and the output says how many events were left out. It must be a real date. Left out, the last day is the last day anything happened.
- **People who never came back.** An idea is only recorded as coming due when its owner opens their mistakes again. The report now also counts ideas someone got wrong that never came due in the record, and says they are in neither the "cleared" nor the "first check" figure. Read those two figures as "of the people who came back".
- **Test sessions are kept apart.** A browser with no profile code, or with the test clock on, is recorded as a test session. So open the check page first (it gives the browser its code), and never move the test clock in a participant's session.
- **Time in use** counts only while the page is visible and focused, and stops 30 seconds after the last key, tap, scroll or pointer movement. A student reading a long worked example without touching anything for more than 30 seconds is under-counted. The observer's stopwatch is the check on it. Both numbers, 30 seconds and the 15-second count, are choices made for this trial and not findings.
- **It is not evidence of learning by itself.** It says an idea was cleared by a new question on a later day. It cannot say whether the student could explain it. That is what the observer and the teacher-scored written tasks are for.

## Removing a participant, and checking it is gone

Corrected 22 December 2026. The earlier steps told the reader to reset the database, which removes everyone's work and every approval, and did not mention reports.

1. **Browser.** Open `/practice/rehearsal-check` in their profile and choose **Remove this browser's study data**. If the browser sent any reports, it first asks the site to delete each one, and the site answers only after reading its database back.
   - **"Removed."** Everything the site stored in that browser is gone, and each report it sent is confirmed deleted. "No earlier work" reads **Ready**.
   - **"Nothing in this browser was removed."** A report could not be withdrawn (the site was not running, or the connection dropped). Nothing was deleted, because the receipts are the only record of which reports are theirs. Start the site and press **Try again**.
   - **"Empty this browser only"** is offered after a failure. It clears the browser and leaves the reports in the database. The page then lists their references once. Write them down: the person running the session deletes each with `pnpm pilot:reports --db <name> --disposable --remove <reference>`.
   - **"This browser's record of the reports it sent can't be read."** Nothing is removed. The person running the session deletes the reports with `pnpm pilot:reports`, then empties the browser profile.
   - It keeps only the profile code. Deleting the whole browser profile removes that too, but withdraws no report, so use the button first.
   - **If the profile is already gone** (deleted, cleared in the browser's own settings, or a private window that was closed), its receipts went with it and the reports did not. No report holds a name, account or profile code, so nothing can pick out that participant's. (Corrected 22 December 2026, second review: an earlier report said the profile code on the sheet could. It cannot.) `pnpm pilot:reports` lists every report with its time and section. Delete the ones that can only be theirs, or, with everyone's agreement, all of them with `--remove-all`. Tell the participant which was done.
2. **Database.** A guest's answers were never there. Their reports are gone after step 1. To check, run `pnpm pilot:reports --db <name>`, or have a member of staff open the staff reports page: none of the participant's should be listed. **Do not reset the database to remove one person**: `--reset` deletes every other participant's reports, every approval and every staff note. If a test account was used, remove that account's records only when the whole rehearsal is over, by a reset that everyone running it has agreed to, after writing a version list (`pilot:manifest`) if the approvals matter.
3. **Sign-in provider.** If a test account was created for the session, the owner deletes it in Clerk's development dashboard. Nothing in this repository can do or check that.
4. **Downloaded session records.** Delete the participant's `rehearsal-record-<code>.json` files wherever they were saved. Nothing in this repository knows where that is.
5. **Paper and recordings.** Session sheets, the list of participants' codes and any recording are outside the site. They need their own rule (below).
6. **What cannot be removed.** Staff's own observation notes about the session, the terminal's log of page addresses on the computer that ran the site, and anything Clerk's development instance recorded. Say so before the session, in the consent wording.

### Draft checklist for a removal request (for the owner to change and approve)

Nothing here is decided. It is a draft so that the decision has something to mark up.

- [ ] Who asked, on what date, and for which participant number (never a name in this repository).
- [ ] Step 1 done in their browser profile, and which of the three outcomes was shown.
- [ ] If "Empty this browser only" was used: the listed report IDs, and the member of staff who closed each on the staff reports page.
- [ ] Their downloaded session records deleted, by whom.
- [ ] Their code struck from the list given to `pilot:report`, and any figures already worked out worked out again.
- [ ] Their session sheet and any recording dealt with as the retention decision says.
- [ ] The participant (and guardian, if one consented) told what was removed and what could not be.

### Draft of what a participant is told (for the owner to change and approve)

Not approved, and not to be used until the owner has decided consent, guardian permission and retention (decisions 2, 5, 6 and 15 in the [tracker](physics-phase-7-5-progress.md)). Each line is something the site actually does.

- Your answers stay in this browser. We do not see them unless you show us.
- The browser keeps a list of what happened: which pages and buttons, and whether each answer was right. It does not keep what you typed. We copy that list only if you agree, at the end.
- You will not sign in, and we do not ask for your name on this computer.
- If you spot a mistake in the lesson, tell us and we will write it down. *(If the session was started with `--reports`: "…or use Report an issue. What you type there is kept on this computer. You can take it back yourself from this browser, or ask us to. Nothing in it says who you are, so once this browser's data has been removed we can no longer tell which report was yours, and can only delete every report from the session.")*
- The sign-in service the site uses is contacted by every page, though you are not signed in. It learns that a browser opened the site, and not who you are.
- You can stop at any time, and ask us to remove what was kept. We can remove everything in the browser and anything you reported. We cannot remove our own notes about the session: *[the owner's rule for those]*.
- We keep *[what]* for *[how long]*, and *[who]* can see it. *(The owner's decision. Options are in the remediation report.)*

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
