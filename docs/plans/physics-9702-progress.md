# Physics 9702 · Phase 5 progress and tomorrow

Handoff for [Phase 5](physics-9702.md#phase-5--make-tomorrow-useful). Practice is saved to an account, a missed idea comes back the next day as a new question, and Dashboard says what to do next and why. No migrations, production access or production data writes.

![Dashboard the day after a miss](physics-9702-progress/dashboard-1440.png)

More: [Review mistakes](physics-9702-progress/mistakes-1440.png) · [Course](physics-9702-progress/course-1440.png) · [Results](physics-9702-progress/results-1440.png) · Mobile: [Dashboard](physics-9702-progress/dashboard-390.png) · [Review mistakes](physics-9702-progress/mistakes-390.png) · [Course](physics-9702-progress/course-390.png) · [Results](physics-9702-progress/results-390.png)

## What ships to whom

Almost everything needs `PHYSICS_9702_PILOT=local` in development. A production build ignores the variable, answers 404 for these routes and sends no study data.

**One change reaches everyone when this merges:** Dashboard's "Up next" has a new order, a reason and a "Show something else" button. The streak now reads "study streak".

## Changed routes

| Route | In the pilot | Otherwise |
|---|---|---|
| `/dashboard` | Next task with its reason, lessons marked read, questions answered, Review mistakes, and an offer to keep work done before signing in | New "Up next" order only |
| `/practice/mistakes` | Missed ideas, due ones first, with past answers and what was cleared | 404 |
| `/practice/session?review=…` | One new question on each missed idea | 404 |
| `/practice`, the course page | Link to Review mistakes, once there is something in it | As before |
| Results | What was cleared and what comes back tomorrow | 404 |
| `POST /api/practice/check` | Also saves the answer for a signed-in student | 404 |
| `POST /api/practice/notebook`, `POST /api/study/sync` | Missed ideas, and keeping a student's devices in step | 404 |
| `GET /api/practice/clock?days=1` | Moves the test clock. `days=0` goes back. | 404 |
| `/admin/courses/physics-9702` | Marks questions kept back, and lists ideas where students need another question | Off |

## Exit evidence

| Exit test | Evidence |
|---|---|
| With the clock moved to tomorrow, Dashboard opens a fresh question for the missed skill | Missed a graph question, moved the clock one day, followed "Up next". It opened the question kept back for that skill, never seen before. Passed as a guest and signed in. |
| Another student sees none of it | A second account on the same browser had an empty notebook. Each account has its own place on the device, and the server reads only the signed-in student's rows. |
| Card streak and due queue stay accurate | With a 3-day streak and 2 cards due, two practice answers made the streak 4 days. The card goal stayed at 0 of 20 and the card schedules didn't change. |

The unit, route and local database tests pass (1,420).

Checked in Chromium:

- 320, 390, 768 and 1440px with no sideways scrolling, and axe with no violations on Dashboard, Review mistakes, the course page, practice setup and results
- skipping a suggestion by keyboard, with focus kept and the change announced
- a failed and a slow notebook request, and losing the connection while an answer is being checked
- one student on two devices at once: the first answer stands, and the other device says so
- adding a guest's work to an account, then opening it on another device
- guest work the server couldn't read: it stays on the device, and the page says so

## How it decides

**A miss** opens an idea, due the next day in the student's own time zone. It clears only with a **new** question, answered right **without the hint**, on a **later day**. An extra question straight after a miss never clears it. With the hint, it is asked again the next day. A question we withdraw never counts against a student.

**Up next**, in order:

1. a practice set left part way, for 7 days
2. due flashcards, once a visit
3. missed ideas that are due
4. the last lesson opened, unless marked read
5. an unfinished deck, or the last page opened
6. saved sections and decks
7. the next lesson not marked read

"Show something else" moves to the next one and puts the skipped one aside until tomorrow.

## Decisions

- **One question for each of the 13 skills is kept back** for the check on a later day. Ordinary sets draw on 26 questions, down from 32. Seven new questions were written for this, so there are now 39.
- **States are worked out from answers every time**, so sending an answer twice or out of order can't change the result.
- **First answers stand.** The account keeps the first answer to a question in a set. Marks, places and bookmarks take the newest change.
- **Signing in never moves work by itself.** Someone else may have used the computer, so Dashboard asks.
- **Practice counts as a study day, never as cards.**
- **Accuracy shows after 10 answers.** Before that, only the number answered. No skill is ever rated.
- **Running out of questions is our gap.** The idea says "No new question yet" and appears on the staff page.
- **Events carry IDs and outcomes only.** Locally they fire as `ralevel:track` on the window and are never sent.

## Review locally

```sh
pnpm install && pnpm db:up
# apps/website/.env.local must point at local Mongo (27027) with development Clerk keys.
cd apps/website
PHYSICS_9702_PILOT=local REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false \
  pnpm exec next dev --webpack -H localhost -p 3219
```

1. Open `/practice/session?course=cambridge-physics-9702&topic=2.1&section=motion-graphs` and get one wrong.
2. Open `/practice/mistakes`. It says "Tomorrow".
3. Open `/api/practice/clock?days=1`. Dashboard now offers the new question.
4. Press "Back to today" when you finish.

To start again as a new student, clear the site's local storage.

```sh
pnpm lint && pnpm typecheck && pnpm test
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run
```

## Known limits

- **Not checked:** a real Clerk sign-in. Signed-in journeys used made-up students in a throwaway copy. Also not checked: Safari, Firefox, a physical phone or a screen reader.
- No student has tried it yet.
- On a slow connection, a student with no saved subject can briefly see "What are you studying?" before their missed ideas load. Any other suggestion stays put once shown.
- The test clock moves practice and Dashboard only. The flashcard review page and the weekly goal use the real date.
- Each skill has one question kept back. A student who misses that too may wait for a new one to be written.
- Not built: a week planner, active minutes and tabs on the course list. The plan leaves the planner until the course is mature.
- **Before this opens to students:** review the rate limits, which count by network address, and create the new indexes as part of the release. Decide how long answers are kept, and how a student exports or deletes them.

## Open academic decisions

- A Physics reviewer needs to approve all 39 questions. Gemini solved the seven new ones without seeing the answers and agreed with all seven. It also found one wrong choice that was partly true, now rewritten. That doesn't replace a teacher.
- The open points from [Phase 4](physics-9702-practice.md#open-academic-decisions) remain.

## Rollback

Revert the PR. The new collections (`practiceattempts`, `practicefollowups`, `practicesets`, `lessonstates`) exist only in local databases. `studyactivities` gains an optional count that older code ignores.

## Next

[Phase 6](physics-9702.md#phase-6--give-reviewers-a-production-workflow). Smallest first PR: a staff queue where a Physics reviewer can approve or send back each of the 39 questions.
