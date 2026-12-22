# Physics 9702 Phase 7.5 · moderated beta protocol

The protocol for the first supervised student sessions on lesson 2.1, Equations of motion. It turns section 7.5.7 of the [Phase 7.5 plan](../plans/physics-phase-7-5.md) into something a person can run from: who takes part, what is said, what is written down, how it is counted and what decides the result.

**Status on 22 December 2026: ready to be read by the owner. Not started.** No student has been contacted, recruited or observed. There are no results. The gate has not been attempted and is not passed. Everything under "Results" is empty and stays empty until real sessions fill it.

This document was written by the same engineering work that built the changes it tests. No teacher and no student has read it. The owner approves it, or changes it, before anyone is invited.

**Corrections of 22 December 2026, after the [independent audit](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72) (`docs/audits/physics-phase-7-5-independent-audit.md` on that pull request).** Nothing has been run and there are still no results. Four things in this protocol were wrong or are now stricter:

- **Counting.** `pnpm pilot:report` needs `--participants` with the profile codes from the consented session sheets. Without it nothing is a finding: a code and an unmoved clock do not show that a browser was a participant's. `--through` is the last day counted in every figure, not only in the seven-day one.
- **People who do not come back.** "Ideas cleared" and "first check right" count only ideas that the record shows coming due, which needs the participant to open their mistakes again. The report now prints, beside them, the ideas someone got wrong that never came due. Reconcile it with the observer sheets: a participant who never returned must appear there as never returned, not vanish.
- **"Report an issue" stores nothing** in a session started as this protocol says. A participant who spots a problem tells the observer, who writes it on the sheet. Sign-in pages are closed.
- **Removal.** One participant is never removed by resetting the database. The steps are in the [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md), with a draft checklist.

The gates in this protocol are unchanged and are still proposals waiting for approval: 4 of 5 unaided on each combined task in wave one, 6 of 7 in wave two, no unresolved critical problem, and two dry runs by people who did not build the pilot. Before the first session, `pnpm pilot:preflight --db <name> --url <site> --students` must show nothing blocked. It never says "go": the remaining lines are people's evidence.

## Rules that hold throughout

1. Nothing here is filled in from anything but a real session with a real student. No row is estimated, rehearsed into or copied from a script run.
2. A failed row is never removed, reworded or re-run to turn a result green. A wave that fails stays in this file as a failed wave.
3. Participants are numbers (P01 to P12). No name, school, email address, phone number or photograph is written on any sheet, typed into the site, or kept with a session record.
4. Screens and voices are not recorded unless the consent the participant gave covers it.
5. Participants are **guests**. Nobody signs in. That holds until the sign-in checks have been run with the owner's two test accounts ([tracker](../plans/physics-phase-7-5-progress.md), decision 13).
6. The test clock is never moved in a participant's session. A return visit is a real later day.
7. The development server is never opened to a network, tunnelled or published. Sessions happen at the computer that runs it, or on a supervised device on an isolated network the owner has approved.
8. A session stops at once if a participant's private details are exposed, or if the site marks or teaches something in a way that could mislead them. See "When to stop".

## What must be true before the first session

| Needed | State on 22 December 2026 |
|---|---|
| The five wrong answers the audit found are no longer marked right (A01) | Fixed in code, Phase 7.5.2. **The marking rule is an engineering proposal that no teacher has signed** |
| The lesson and its questions approved by a qualified Physics reviewer (A02) | **Open.** No review has taken place. The site reports 0 of 9 syllabus points ready. See the [teacher review](physics-phase-7-5-teacher-review.md) |
| The same reviewer has agreed the scoring of the two written tasks below | **Open.** The scoring guide in this file is a proposal |
| A private, repeatable rehearsal that reports nothing (A03, A04) | Done, Phase 7.5.1 |
| A session record that can tell a delayed success from a repeat (A08) | Done, Phase 7.5.6a. Tried by scripts only |
| Consent wording, guardian permission, removal and how long things are kept | **Not decided.** Owner's decisions 2, 5 and 15 |
| A way to use a phone that does not expose the development server | **Not arranged.** Hold the phone-first participants until it is (decision 4) |
| Sign-in paths proven with real test accounts (A05) | **Open.** Participants are guests until it is |
| The fix for a number edited straight after it is refused (A20), tried with a phone keyboard | **Not done.** Tried in a desktop browser only |
| An internal dry run of this script, by two members of the team who did not build it | **Not done** |

Every row must read done, or be accepted in writing by the owner, before a student is invited. Today two rows are done and eight are not.

## Who takes part

Twelve volunteers, in a first wave of five and a second of seven.

- Taking Cambridge International AS Level Physics 9702, sitting in 2027.
- Aim for four who have recently started kinematics, four who say they struggle with motion graphs, and four who are revising it with confidence.
- At least six who mostly study on a phone. Both major phone systems. At least one on a constrained connection.
- A mix of people who know the site well and people who have never used it. Not only the community's most active members.
- Anyone who uses assistive technology is welcome, and the session is arranged around what they use.

**Recruitment is through the team's normal consent process, after the readiness table above is clear.** Participant and guardian permission are obtained through that process. Contact details are kept apart from everything in this file and from the session sheets. This document invites nobody and no outreach is part of this work.

Not being able to fill a group is written down as it is. It is not fixed by counting one participant in two groups.

## Who runs it

| Role | Does | Does not |
|---|---|---|
| Moderator | Reads the script. Stays quiet. Gives the neutral prompt when the rule allows | Name a button, suggest a search word, explain the physics, or react to a right or wrong answer |
| Observer | Fills the observer sheet. Keeps time. Downloads the session record at the end | Speak to the participant during a task |
| Physics teacher | Scores the two written tasks afterwards, without seeing how the participant did on the site | Score from the site's marks |
| Owner | Approves the protocol, the consent wording and the decision at the end | |

The moderator and the observer may be one person only if nobody else is available, and the sheet says so. The person who built the feature being tested should not moderate it.

## Before each visit

1. Consent is in hand for this participant, and guardian permission where needed.
2. The site was started with `pnpm pilot:dev`, and `pnpm pilot:preflight --db ralevel_pilot --url http://localhost:3217` reports nothing failed.
3. The edition is 2025–2027 and the revision of the lesson is the one the reviewer approved. Write the revision on the sheet.
4. A browser profile that is this participant's alone. On a first visit it is new. On a return visit it is the same one as before.
5. Open `/practice/rehearsal-check` in that profile. It must read **This browser is ready** on a first visit. On a return visit it reads "Ready, if what's marked Check is expected", and the only row marked Check should be **No earlier work**, showing that participant's own answers.
   - **Nothing is reported** and **Disposable database** must read Ready. If either does not, stop.
   - **The clock is today** must read Ready. If it does not, stop: the test clock has been moved.
   - **Who is signed in** must read "Nobody".
6. Write the **profile code** on the sheet beside the participant's number. If two participants ever show the same code, they share a profile and would see each other's work: stop and start a clean profile.
7. Nothing else is capturing the screen. Close anything that records or shares it.
8. A real time for the return visit is agreed, one or two days on.

## What is said, and what is not

Read this before the first task, in these words:

> "We're testing the site. You can stop at any time. Say what you expect to happen. I'll stay quiet unless you're blocked."

Then:

- Give each task in the words below, and no others.
- Do not name a button, a page or a search word.
- Do not say whether an answer is right.
- If the participant asks a question, say "What would you try?" once. Write the question down.
- **After 90 seconds stuck**, offer one neutral prompt: "What are you looking for right now?" Write "assisted" for that task and the time. If they are still stuck after a second 90 seconds, write "blocked", tell them where to go, and move on. A task that needed a prompt is not unaided, whatever happens next.

## Day 0 · about 20 minutes

Start at Home, signed out, at the top of the page.

### Task 1 · Find and explain

> "Your Physics teacher has just covered a journey where the object turns round. Find something that would help you explain its velocity graph."

Watch: the first thing they tap, anything they type, whether they pick the exam board more than once, wrong turns, and the time until the right section is on screen.

### Task 2 · Use the graph

> "Predict displacement and distance. What do the slope and shaded parts mean? Make a change that makes both distances equal."

Write down their explanation **before** they touch the graph and **after**, in their words. If they had to be told to use a control, the task is assisted.

### Task 3 · Recover and transfer

> "Try a question. If someone counted the backwards part as forwards, how would they find out what went wrong? Now try a different one."

A mistake the participant makes for themselves is what is wanted. If they make none, ask them to choose the answer that counts the backwards part as forwards, and mark the row **scripted miss**: it is left out of every accuracy figure. Write down whether they can say what the feedback told them, and whether they can explain their method on the next question.

### Task 4 · Save and return

> "Keep this explanation for later. Leave halfway through a short set, reopen it and finish. Find what you saved. What will you do tomorrow?"

Write down: which section they saved, what happened when the set was reopened, how they read the results page, where they think their work is kept, and what they say they will do next.

### The two written tasks

For the four participants who are revising with confidence, and anyone else who is willing. On paper, with the screen turned away.

> "Without looking, derive one of the equations of motion from a velocity–time graph."
>
> "Describe how you would find the acceleration of free fall by dropping something. Say what you would measure and what you would do with it."

The paper is labelled with the participant's number only and goes to the Physics teacher. The observer does not mark it.

### The survey

On paper, after the tasks. Circle 1 (not at all) to 5 (completely).

| | 1–5 |
|---|---|
| I could find the right lesson | |
| I could explain what the area below the axis means | |
| The feedback on a wrong answer was useful | |
| The page was easy to read | |
| I know what to do tomorrow | |

Then, in their own words:

1. "What did you think was saved?"
2. "What would you remove?"
3. "When would you choose your current revision resource instead?"
4. "Which step would you try again without help?"

The ratings are compared with what the participant was seen to do. A 5 for explaining negative area beside an explanation that was wrong is written down as exactly that.

### Before they leave

1. With their agreement, open `/practice/rehearsal-check` and choose **Download the session record**. Keep the file with the sheet, under their number.
2. Leave the profile as it is. It is needed for the return visit.

## Day 1 or 2 · five to ten minutes

Same participant, same profile, a real later day. Open the site at Home. Give no address and no link.

### Task 5 · Come back

> "Show me what you would work on next. Try the follow-up and tell me why the answer changed."

Write down: what they chose on the dashboard or Home, whether they found the due check without help, whether the question was new to them, whether they used the hint, whether the answer was right, and whether the idea then showed as cleared.

A participant who is brought back by the moderator's appointment has made a **scheduled** return. That is not the same as choosing to come back, and it is never counted as one.

Download the session record again. It now holds both visits and replaces the first file.

## Day 7

No session. If the participant has used the same profile between visits of their own accord, that shows in the session record as a visit on a day with no appointment. Ask to download the record once more only if they agreed to that at the start.

Report voluntary visits with something done apart from moderated ones. Send no reminder that leans on guilt, a streak, or a deadline that does not exist.

## The observer sheet

One per participant per visit. Numbers and ticks. Quotes only with anything identifying taken out.

| | |
|---|---|
| Participant number | P__ |
| Profile code (from the check page) | ____-____ |
| Date, and day of the study (0, 1, 2…) | |
| Device: phone / tablet / laptop. System. Connection: normal / constrained | |
| Knew the site before: never / a little / well | |
| Group: recently started / struggles with motion graphs / confident reviser | |
| Lesson revision shown | |
| Moderator and observer | |
| Assistive technology in use | |

| Task | Unaided / assisted / blocked | Seconds to useful content | Wrong destinations | Notes |
|---|---|---|---|---|
| 1 Find and explain | | | | First tap: ____ Typed: ____ |
| 2 Use the graph | | | | Before: ____ After: ____ |
| 3 Recover and transfer | | | | Natural miss / scripted miss. Idea missed: ____ |
| 4 Save and return | | | | Thinks work is kept: ____ |
| 5 Come back (day 1 or 2) | | | | Chose: ____ |

| For task 3 and task 5 | |
|---|---|
| The mix-up they showed before the feedback | |
| What they said after it | |
| First attempt right? | yes / no |
| Hint used? | yes / no |
| On the return day, was a check due and was a new question ready? | due and ready / due, none ready / not due |
| The check: new question? right? | |
| Did the idea show as cleared? | |
| Saved section still there after reopening? | |
| Unfinished set reopened at the right place? | |

| To finish | |
|---|---|
| One thing that got in their way, in their words, with nothing identifying | |
| One thing they would remove | |
| Anything that stopped the session | |
| Session record downloaded? File name | |

Problems, and whether a fix was tried again with students, go in the staff student-test page (`/admin/courses/physics-9702/pilot`) once the owner authorises its use for this study. It numbers students and asks for no names.

## When to stop

Stop the session, thank the participant, and write down what happened, if:

- a name, an email address or anything else private appears on screen or in anything kept;
- the site marks a right answer wrong, or a wrong answer right;
- the lesson says something about the physics that the moderator or observer believes to be wrong;
- a participant cannot go on and nothing on the page lets them;
- the participant asks to.

Each of these is a **critical** problem until a named person has looked at it and said otherwise in writing. A marking or content problem goes to the Physics reviewer, not to the engineer.

## How each figure is counted

Two sources, kept apart: what a person saw, and what the browser recorded.

**From the observer sheet only.** Whether a task was unaided. What the participant said before and after. Whether the feedback was understood. Whether they can explain a new method. Where they think their work is kept. Nothing the site records can answer these.

**From the session record**, with `pnpm pilot:report <the downloaded files> --participants <the codes on the consented session sheets> --through <last day of the study>`. It opens no database and sends nothing. It prints eleven lines. Each gives a count and what it is out of, never a percentage.

| Line | What it can support | What it cannot |
|---|---|---|
| People, visits, events | That every participant's file was read, once | |
| Time in use | A floor for time on lesson and question pages | Time spent reading without touching. The observer's stopwatch is the check |
| Lesson marked read | | That it was read |
| Went from the lesson to a set in the same visit | Whether the lesson leads to practice | |
| Answered a question inside the lesson | | |
| Sets finished, of sets started | Includes sets with a skipped or withdrawn question, said separately | Whether an unfinished set was abandoned or is still open |
| Ideas cleared, of those that came due with a new question ready | The return task, counted | That the student can explain the idea |
| First check of a due idea right without the hint | Delayed success, apart from a repeat, a hinted answer and an early check | Anything about a student who never tried |
| Dashboard suggestions followed, of those shown | Whether the next step is found | Why it was not followed |
| Came back on a later day | Scheduled and voluntary together. **Split them by hand from the sheets** | |
| Came back within seven days | Only for those whose seven days are over. The rest are said to be left out | A retention rate |

A participant who clears their browser or uses a second profile is two people to the report. The sheet's profile code is the check: every file's code must match one sheet.

A scripted miss in task 3 is in the session record like any other answer. Take those participants out of the accuracy figures by hand, from the sheets, and say how many.

## The two written tasks, scored by a teacher

Scored by the Physics teacher from the paper alone, with the participant's number hidden if that can be arranged, and **before** the teacher sees that participant's results on the site. The two sets of results are then set side by side. They are never added together.

The guide below is a proposal by the engineering work. The teacher changes it as they see fit, signs the version they use, and it is that version which is kept here.

| Derivation from a velocity–time graph | 0 | 1 | 2 |
|---|---|---|---|
| Starts from a correct graph for uniform acceleration, with its axes and the quantities named | Absent or wrong | Partly | Clear |
| Uses the gradient or the area correctly, and says which | Absent or wrong | Used, not explained | Used and explained |
| Reaches a correct equation, with each step following from the last | No | With a gap or a slip | Yes |
| Says when the equation holds | No | | Yes |

| Finding the acceleration of free fall | 0 | 1 | 2 |
|---|---|---|---|
| Says what is measured, and with what | Absent | One of the two | Both |
| Says how the measurements give a value | Absent or wrong | Named, not shown | Shown |
| Repeats, or uses a graph, to reduce uncertainty | No | Mentions it | Says how |
| Names something that would make the value wrong, and which way | No | Names it | Names it and the direction |

The teacher also writes one sentence per participant: what this student can do without the site in front of them. That sentence, not the score, is what is compared with the site's results.

## The decision rule

Three combined tasks are judged:

- **Find and explain.** Tasks 1 and 2.
- **Recover and transfer.** Task 3.
- **Save and return for delayed work.** Tasks 4 and 5.

A combined task is unaided only if every part of it was.

**Wave one, five students.** The gate is met only if:

1. at least **four of five** complete each combined task unaided; and
2. there is **no** unresolved critical problem of marking, teaching, privacy or a blocked journey; and
3. the three biggest problems seen, ranked by how serious and how often, are written down with what was seen.

Wave one's results are kept as they are, whatever is fixed afterwards.

**Between the waves.** Fix the three biggest problems. Anything that changes what a student reads or how they are marked goes back to the reviewer first.

**Wave two, seven students.** The same three combined tasks. Proposed gate: at least **six of seven** unaided on each, no unresolved critical problem, and each of the three fixes seen to work with students. This second gate is a proposal for the owner to accept or change before wave two starts, not after.

**Before Phase 8**, all of these, and the owner's approval:

- both gates met;
- the reviewer has approved all nine syllabus points, 9 of 9, and how long the review took is written down;
- the count of follow-ups that were due and had a new question ready, beside the count attempted, with the reviewer having read both;
- the raw outcomes in this file, failed rows included.

**If there are fewer than five real delayed attempts** across the cohort, say so, gather more within the same cohort if participants are willing, and state the uncertainty in words. Five scheduled returns are not a retention figure and are never written up as one.

**If the first gate fails**, write down the failed wave, make the corrections, and start a new decision with a new wave. The failed five are not replaced, topped up or re-run.

## What to work on while the beta runs

First, anything seen that touches the reader's toolbar and layout, the next-step wording, an idea with no new question left, load and freshness, the two explanations that were reworded, the flashcard and paper links, or typed numbers (A11 to A15, A18 to A20). The chapter page (A16) can wait. No paid AI drafting until the owner has turned it on and compared one job with the provider's bill (A17).

Not before there is evidence for it: a new paper workspace, more subjects, a weekly planner, points or streaks, or a rebuild of the graph, which the audit found to work.

## What is kept, and for how long

The suggestions in the [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md) stand until the owner decides otherwise: participant numbers only, browser profiles kept until the return visit and no longer than 14 days after the first, session records kept as long as the sheets and no longer, and no recording unless consent covers it. To remove a participant's work, follow "Removing a participant, and checking it is gone" in that guide. It covers the browser, the database, the sign-in provider, the downloaded files and the paper.

## Results

**None.** No session has been held.

### Wave one

| Participant | Find and explain | Recover and transfer | Save and return | Critical problems | Notes |
|---|---|---|---|---|---|
| P01 | No data | No data | No data | No data | |
| P02 | No data | No data | No data | No data | |
| P03 | No data | No data | No data | No data | |
| P04 | No data | No data | No data | No data | |
| P05 | No data | No data | No data | No data | |
| **Unaided, of 5** | No data | No data | No data | | **Gate: not attempted** |

### Wave two

| Participant | Find and explain | Recover and transfer | Save and return | Critical problems | Notes |
|---|---|---|---|---|---|
| P06 to P12 | No data | No data | No data | No data | |
| **Unaided, of 7** | No data | No data | No data | | **Gate: not attempted** |

### The three biggest problems after wave one

No data.

### Delayed work

| | Count |
|---|---|
| Ideas that came due with a new question ready | No data |
| Of those, attempted | No data |
| Of those, right at the first check without the hint | No data |
| Returns that were scheduled | No data |
| Returns that were the participant's own choice | No data |

### The written tasks

| Participant | Derivation (of 8) | Free fall (of 8) | The teacher's sentence | Scored by, and when |
|---|---|---|---|---|
| | No data | No data | No data | No data |

### Survey

No data.

### The session record's eleven lines

No data. To be pasted here from `pnpm pilot:report` once real files exist, with the command used.

## Sign-off

| | Name | Date |
|---|---|---|
| Protocol approved by the owner | Not approved | |
| Consent wording approved | Not approved | |
| Written-task scoring guide signed by the Physics teacher | Not signed | |
| Second gate (6 of 7) accepted before wave two | Not decided | |
| Wave one decision | Not made | |
| Wave two decision | Not made | |
| Approval to begin Phase 8 | **Not given** | |
