# Physics 9702 · Phase 7 Kinematics and the student test

Handoff for [Phase 7](physics-9702.md#phase-7--finish-kinematics-and-test-the-experience). Every 2.1 syllabus point is now taught, shown, checked in the lesson, practised and asked again on a later day. Staff have a page to run the student test and record the decision. No migrations, production access or production data writes.

> **The exit test is not met yet, and code can't meet it.** No Physics reviewer has approved anything in 2.1, and no real student has tried it. AI agents walked through the tasks to find problems early. They are labelled as simulated below and are not counted as students anywhere.

![A question in the lesson, straight after the part it checks](physics-9702-kinematics/check-1440.png)

More: [Launch at an angle](physics-9702-kinematics/launch-1440.png) · [Student test](physics-9702-kinematics/pilot-1440.png) · [Coverage](physics-9702-kinematics/coverage-1440.png) · Mobile: [Area](physics-9702-kinematics/area-390.png) · [Changing the graph](physics-9702-kinematics/explore-390.png) · [Tangent](physics-9702-kinematics/tangent-390.png) · [Home the next day](physics-9702-kinematics/home-tomorrow-390.png) · [Student test](physics-9702-kinematics/pilot-390.png)

## Release decision

**Wait. Don't start Phase 8 content yet.** It can change when all three are true:

1. A Physics reviewer has approved the nine points: 5 lesson sections and 50 questions.
2. At least 4 of the first 5 students finish each task alone, with nothing serious open.
3. The top three problems real students hit are fixed and tried again.

The student test page works these out and refuses "Grow the course" until they are met.

## What ships to whom

| Who | What changes when this merges |
|---|---|
| Students, production | Search shows the best match first. On Dashboard, saved work and saved sections sit above the subject picker. |
| Staff, production | Nothing. The new page and routes are off. |
| Local pilot (`PHYSICS_9702_PILOT=local`) | Everything below |

## Changed routes

| Route | What changed |
|---|---|
| `/learn/…/kinematics/equations-of-motion` | Complete notes, drawn graphs, and a question straight after the part it checks |
| `/practice`, `/practice/session`, `/practice/mistakes` | 50 questions, graphs in questions and answers, always another try after a mistake |
| `/` | Shows questions ready today, only when there are some |
| `/dashboard` | Saved work first, and what else is ready today |
| `/admin/courses/physics-9702/pilot` | **New.** Script, students, problems and the decision |
| `/admin/courses/physics-9702/coverage` | Links to the exact part of the notes for each point |
| `POST /api/admin/courses/pilot` | **New.** Staff only, local pilot only |

## Coverage of 2.1

Every point also has at least two practice questions and one kept for a later day.

| Point | Explained in | Shown by | Question in the lesson |
|---|---|---|---|
| 2.1.1 Distance, displacement, speed, velocity, acceleration | Describing motion | Average velocity example | Average velocity |
| 2.1.2 Graphs of motion | Motion graphs | Three graphs of one journey | Match a journey to its graph |
| 2.1.3 Displacement from area | Motion graphs | Starting backwards | Displacement when a robot turns back |
| 2.1.4 Velocity from gradient | Motion graphs | Tangent figure with a worked line | Velocity at one instant |
| 2.1.5 Acceleration from gradient | Motion graphs | Starting backwards | Which part has the greatest acceleration? |
| 2.1.6 Deriving the equations | Equations | Area split into two | Derive one yourself |
| 2.1.7 Using the equations | Equations, Free fall | Converting units | Choose an equation, The highest point |
| 2.1.8 Measuring *g* | Free fall | Sample readings for six heights | Plot a graph to find *g* |
| 2.1.9 Motion in two directions | Two directions | Off the table, a ball kicked at an angle | Two marbles, Speed at the highest point |

**Written: 9 of 9. Approved: 0 of 9.**

## Simulated walkthroughs

Not student results. AI agents each got a character, a phone-sized browser and the tasks below, with no help. Two went before the fixes and two after. Of the second pair, one did all three tasks and one only did the second, much more thoroughly. Each finished what it tried.

| Top problem before | Fix | After |
|---|---|---|
| After some wrong answers there was no other question to try | Practice brings back the oldest question on that skill, marked "repeat". Two questions added where there were fewest. | Fixed. Both always got another question. |
| Saved sections and next-day questions were hard to find | Saving says where to find it. Dashboard puts saved work first. Home shows what is ready today. | Mostly fixed. The next-day question was easy to spot. The saved section was found, but only after a pause, so the subject list below it now has its own heading. |
| The verdict on "Predict first" slid under the header | The page brings it into view | Fixed. Neither had trouble. |

The second pair also led to these fixes, which I checked in a browser but no tester has tried again:

- **On a phone, the graph stays in view** while the sliders and the Area and Gradient buttons are used.
- **Search shows the best match first.** It used to open part way down the list after the first letter. This one was already live.
- **The whole explanation comes into view** after checking an answer, not just "Not quite".
- "Signed area" and "Values table" are now in plain words, and guests are told their questions are kept on this device.

Things to watch for with real students: some expect a lesson named "velocity–time graphs" when they search, not "Motion graphs". The lesson is long on a phone.

## Run the student test

1. Find five to eight volunteers who are taking 9702. No one has been contacted.
2. Start the site with `pnpm pilot:dev`, as the [rehearsal guide](physics-phase-7-5-rehearsal.md) describes. The earlier advice here to use `-H 0.0.0.0` for a student's phone is withdrawn (Phase 7.5.1): it opened the development server to the whole network. A phone needs the owner's approval and an isolated network first.
3. Open `/admin/courses/physics-9702/pilot` and follow **How to run it**. It has the words to say and the three tasks.
4. Add each student as you go. They are numbered, so don't write names.
5. Turn the most common problems into fixes, try them again with students, then record the decision.

For the "another day" task, open `/api/practice/clock?days=1` to move practice to tomorrow. `?days=0` brings it back.

## Test evidence

| Check | Result |
|---|---|
| Lint, types, bot tests | Pass |
| Website tests with a local database | 1,663 pass |
| Production build with the pilot variable set | Builds. `/` is still static. No draft notes or questions in the browser files or static pages. |
| Nine student pages at 320, 390, 768 and 1440px, 200% zoom, reduced motion, and in WebKit | No sideways scrolling and no errors from the site |
| Accessibility scan (axe) of those pages | No new problems. Two older ones remain: the home menu's `aria` value and the names of the day buttons on Dashboard. |
| Wrong answers until the questions run out, three rounds | Always another question |
| Guest on a phone: wrong answer, similar question, refresh, save, next day | Works |
| Lesson and practice over a Wi-Fi style address | Works through a local stand-in, not a real phone |
| Student test page: add a student and a problem, try "Grow" | Refused with reasons. A student account is turned away. |

Gemini solved the 15 new or changed questions without seeing the answers and agreed with all of them. Two were reworded or added after that and were only checked by the author's own sums and a second read. That doesn't replace a teacher.

## Decisions

- **One question in the lesson for each syllabus point**, straight after the part it checks. Those in the middle of a section fold to one line, so the notes stay readable.
- **Graphs are drawn from a few points**, not pictures. The site checks areas and gradients against the answer, and each graph has its values and a description in words.
- **Coverage counts the exact part of the notes** that teaches a point, not just the section it is in.
- **The decision publishes nothing.** It records who decided, when and why.
- **No names or contact details** are asked for in the student test.

## Review locally

For a rehearsal with a fixed set of records and a check before it starts, use the [rehearsal guide](physics-phase-7-5-rehearsal.md) in place of the command below.

```sh
pnpm install && pnpm db:up
# apps/website/.env.local must point at local Mongo (27027) with development Clerk keys.
cd apps/website
PHYSICS_9702_PILOT=local REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false \
  pnpm exec next dev --webpack -H localhost -p 3221
```

1. Open the [lesson](http://localhost:3221/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion). Get a question wrong and try a similar one. Save a section.
2. Open the [test clock](http://localhost:3221/api/practice/clock?days=1), then [Home](http://localhost:3221/).
3. Sign in as an owner or admin and open the [student test](http://localhost:3221/admin/courses/physics-9702/pilot). Try to choose "Grow the course".

To start the student test again, empty `coursepilotstudies` in the **local** database.

```sh
pnpm lint && pnpm typecheck && pnpm test
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run
```

## Known limits

- **Not checked:** a real student, a Physics reviewer, a real Clerk sign-in, a physical phone, Firefox or a screen reader. Staff journeys used made-up accounts in a throwaway copy.
- Graphs inside questions can't be edited in the staff editor yet. Their words, choices and answers can.
- "Draft question. Not yet checked by a Physics reviewer." shows on every question until it is approved. Testers found it off-putting, but it is true, so it stays.
- The glossary's wording for "gradient" lives in the database and wasn't changed.
- **Before staff use the student test in production:** create `coursepilotstudies` as part of a planned release.

## Open academic decisions

- Every 2.1 section and all 50 questions need a Physics reviewer. Start in [Review](http://localhost:3221/admin/courses/physics-9702).
- Is the launch at an angle the right depth? The notes work one example at 40° that lands at the height it left.
- Deriving the equations is checked one step at a time, by choosing the next line. A reviewer should say whether that is enough for 2.1.6.
- Settled here: `p21-return-time` and `p21-bench` now ask for 3 significant figures, so *g* = 10 is marked wrong.
- The points from [Phase 1](physics-9702-course-map.md#open-academic-decisions) and [Phase 6](physics-9702-review.md#open-academic-decisions) remain.

## Rollback

Revert the PR. Notes and questions go back to the Phase 6 versions. Any 2.1 item that staff already changed keeps its database copy, so check **Review** for those. `coursepilotstudies` exists only in local databases and nothing else reads it.

## Next

[Phase 8](physics-9702.md#phase-8--complete-as-physics), after the decision above changes. Smallest next PR: the corrections from one Physics reviewer on 2.1, then the fixes from the first five students.
