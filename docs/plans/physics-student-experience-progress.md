# Physics 9702 · student experience fixes, progress

What was done about the [student experience audit](../audits/physics-student-experience-audit.md), following its [implementation plan](physics-student-experience-implementation.md) and [redesign](physics-learning-experience-redesign.md). Written 23 December 2026.

**Nothing here clears the pilot for students.** Every word of teaching that changed is an unreviewed draft. No teacher, student or owner decision is recorded here, because none was made.

## Each finding

"Checked in the browser" means headless Chromium on a private rehearsal database at the sizes named. It does not mean a real phone.

| Finding | What changed | Evidence | Still open |
|---|---|---|---|
| BUG-01 | "See the worked solution first" opens the steps themselves, waits for slow feedback and keeps a retry | Tests. Browser at 320, 390, 768, 1024, 1440: steps open and focused | None |
| BUG-02 | A guest-only rehearsal has no sign-in or sign-up invitation on Home, the dashboard, the study page or the phone menu | Tests. Browser at all five sizes | None |
| BUG-03 | "Saved. Open" lands on the saved row, in view and focused | Tests. Browser at all five sizes | None |
| EDU-01 | The graph's reply is only ever about the graph on the screen, and one press opens the next question | Tests. Browser at all five sizes | Teacher review of the wording |
| EDU-02 | `p21-train-sign` revision 2 states that the acceleration is constant before reasoning about later velocities. Revision 1 is kept | Tests | Teacher review |
| EDU-03 | Lesson revision 3 asks before it tells, has one table of the four equations, and splits the experiment into three written parts | Coverage and write-first tests. All five sections looked at, at 320, 390 and 1440 | Teacher review of all five sections |
| FLOW-01 | The robot question sits straight after the graph it practises: 1,153 px from the top of the section on a phone, was 4,994 px | Tests. Browser at all five sizes | None |
| FLOW-02 | Each section is divided into named parts with a place to stop. The rail, the phone line and "Continue from" know the part | Tests. Browser, for the parts and the rail | "Continue from" a part has tests only |
| FLOW-03 | The notes offer "Return to question 1 of 5" to a student a question sent there. The reading place is left alone | Tests. Browser at 390 and 1440 | None |
| FLOW-04 | Home and the dashboard offer the same next task. A set left part way leads, and a due check is named and counted beside it. What is on the screen first keeps its place | Tests. Browser at 320 and 1440, the same day and a day later | None |
| FLOW-05 | "Changing direction", "reversal" and "turning point" find Motion graphs. Every section result says what it is for | Tests on the real words. Browser at all five sizes | Whether these are the words students use |
| FLOW-06 | Quick revision has a figure in three sections, conditions first, and a short set on each section with its true size said first | Tests. Browser at all five sizes | None |
| FLOW-07 | Results say what the set changed, why and when each idea returns. A hint's cost is said before it is opened. A clean set ends | Tests. Browser at 390 and 1440, a day later: one check right without a hint cleared, one right with it stayed open, on the results and in the notebook alike | None |
| TRY-01 | After 0 right, a worked solution comes first. After two misses on one idea, an optional smaller step, on two ideas only | Tests. Browser at 390 and 1440: nothing sent, saved or counted | A trial. Compare with students before writing more. Teacher review of both |
| VIS-01 | The graph's live values, its effect and its control stay together on a short screen | Tests. Browser at all five sizes | None |
| VIS-02 | The end of a written lesson has no general flashcards link. A studied subject is offered to pin, and never listed again as one to add | Tests. Browser at all five sizes | None |
| SAFE-01 | The lesson says it is a draft at the top. The student gate, preflight and version list now count smaller steps too | Tests. The gate run on a rehearsal is blocked, as it should be | **Everything only a teacher can do** |
| SAFE-02 | Nothing. It is not engineering | | **Every owner decision** |

Screenshots are in [student-ux-fixes](../audits/student-ux-fixes/).

## Assumptions made

The owner asked for all of it without questions. These were decided on the way, and each can be changed.

1. One branch with a commit for each phase, not a pull request for each phase.
2. Teaching changes ship as new draft revisions. Older revisions are kept, unchanged, and pinned by tests.
3. "Parts" and "Think first" are new kinds of lesson block. Staff can edit them like any other.
4. Which part a student was reading is remembered on the device only. An account still keeps the section, so nothing stored for accounts changed.
5. The warning about negative acceleration stays in Describing motion, because four questions link to it.
6. The smaller step is offered inside a set and never in the notes. It covers the sign of an acceleration and signed areas, the two the audit saw go wrong.
7. The general flashcards link was removed only from lessons written for the course. Older notes keep it.
8. What the audit said should wait for real feedback was left alone: a guided mode, gamification, a new dashboard and more subjects.

## Not tested

- A real phone, a screen reader, 200% zoom, Safari or Firefox, and a slow connection.
- A signed-in account in the browser.
- The staff editor in the browser. Its new block types have type checks and unit tests only.
- The 488 tests that need a database. The plan asks for separate permission to run them.
- Whether any of this helps a student. Only students can show that.

## What people still have to do

1. A qualified Physics teacher reviews the versions in `pnpm pilot:manifest`: five sections, 51 questions and two smaller steps. See the [teacher review record](../audits/physics-phase-7-5-teacher-review.md).
2. The owner decides consent, guardian permission, retention, withdrawal and who runs the sessions.
3. Two people who didn't build the pilot run it through on the real devices.
4. Then the first five students, by the [beta protocol](../audits/physics-phase-7-5-beta-protocol.md).
