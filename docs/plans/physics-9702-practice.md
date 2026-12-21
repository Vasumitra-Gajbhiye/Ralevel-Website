# Physics 9702 · Phase 4 practice

Handoff for [Phase 4](physics-9702.md#phase-4--build-a-short-complete-practice-session). One question at the end of every 2.1 section, and short practice sets with hints, feedback, worked solutions and results. No migrations, production access or production data writes.

![Feedback on a wrong answer](physics-9702-practice/feedback-1440.png)

More: [Setup](physics-9702-practice/setup-1440.png) · [In the lesson](physics-9702-practice/lesson-check-1440.png) · [Results](physics-9702-practice/results-1440.png) · Mobile: [Setup](physics-9702-practice/setup-390.png) · [In the lesson](physics-9702-practice/lesson-check-390.png) · [Question](physics-9702-practice/question-390.png) · [Feedback](physics-9702-practice/feedback-390.png) · [Results](physics-9702-practice/results-390.png)

## What ships to whom

Students see no change. Everything below needs `PHYSICS_9702_PILOT=local` in development. A production build ignores the variable, contains no question text and answers 404 for the practice routes.

The 32 questions are original drafts. **No Physics teacher has checked them**, and every set says so.

## Changed routes

| Route | In the pilot | Otherwise |
|---|---|---|
| `/practice` | Choose topics and start. `?course=…&topic=2.1` ticks a topic. | Redirects to `/mcq-practice` |
| `/practice/session` | A set. The address becomes `?id=…`, so a refresh reopens it. | 404 |
| `…/equations-of-motion` | A question after each section, a Practice tab, and Practise or Resume at the end | As before |
| `…/kinematics` | Link to practice | As before |
| `…/kinematics/practice/*`, `…/equations-of-motion/mcq-practice` | Open `/practice`. The sample Waves questions can no longer appear here. | As before |
| More → Practice | `/practice` | `/mcq-practice` |
| Search | "Physics questions", "9702 questions" and "2.1 practice" find practice | As before |
| `POST /api/practice/{set,similar,questions,check}` | Questions without answers, and marking | 404 |
| `POST /api/learn/reports` | Also accepts a report on one question | 404 |
| `/admin/courses/physics-9702` | Every question with its answer, replies and marking | Off |

## Exit evidence

| Exit test | Evidence |
|---|---|
| The graph journey works through a second question | Lesson → Motion graphs question → wrong → "Try a similar question" → a different question on the same idea. Survives a refresh. |
| A wrong answer leads to the exact explanation | Each reply is about the answer chosen. Its link opens the paragraph that explains it. A test checks that every link target exists. |
| A missing question gives an honest alternative | Topics without questions link to the lesson. Sets are never padded. Seen questions return only when asked for, labelled "Repeat question". |
| A duplicate submission records one attempt | Double click, Enter while sending, retry after a failure, refresh and two tabs all leave one attempt. |

Checked in Chromium:

- 320, 390, 720 (200% zoom), 768 and 1440px, with no sideways scrolling
- a whole set by keyboard only
- failed, slow and empty submissions, Back while an answer is being marked, a withdrawn question, blocked and full storage, no JavaScript
- axe on setup, question, calculator, feedback, results and both lesson views

The unit, route and local database tests pass (1,052). One question was also answered in WebKit, Safari's engine, at phone width.

## Decisions

- **Questions live in code** (`src/lib/course/questions`), served only from the server. Answers leave only after a student submits. Phase 6 can move them to the database.
- **Raise `revision` with every change** once questions are live. A saved set keeps the revision it started with. Set `withdrawn` to take a flawed question out: it stops counting everywhere.
- **Sets stay on the device.** Accounts come in Phase 5.
- **The score counts first answers to new questions only.** Extra questions, repeats, skips and hints are listed separately.
- **A pattern is named only when two first answers show the same mix-up.**
- **An answer that can't be read is never wrong.** A missing unit, or too few significant figures, asks the student to fix it.
- **The question in the lesson is used last in a set**, so practice starts with something new.

## Review locally

```sh
pnpm install
# apps/website/.env.local must point at local Mongo (27027) with development Clerk keys.
cd apps/website
PHYSICS_9702_PILOT=local REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false \
  pnpm exec next dev --webpack -H localhost -p 3218
```

```sh
pnpm lint && pnpm typecheck && pnpm test
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run
```

Practice needs no fixtures. To start again as a new student, clear the site's local storage.

## Known limits

- **Not checked:** Safari itself, Firefox, a physical phone, a screen reader, or the staff question list in a signed-in browser.
- No student has tried it yet.
- Only 2.1 has questions. There are 32, so a keen student runs out after about six sets.
- Clearing the browser loses the sets. They don't follow a student to another device.
- Anyone who edits the requests can ask for a mark without having seen the question. Nothing depends on the score yet. Phase 5 should record attempts on the server before anything does.
- **Before this opens to students:** review the rate limit. It counts by network address, and a whole school shares 1,500 requests in 10 minutes.

## Open academic decisions

- A Physics reviewer needs to approve all 32 questions. The staff page lists each one with its marking. Gemini solved them without seeing the answers and agreed with all 32. It then read the full marking, and its corrections are in. That doesn't replace a teacher.
- `p21-return-time` and `p21-bench` accept an answer found with g = 10, because it rounds to the same 2 significant figures. Asking for 3 figures would tell them apart.
- The three from [Phase 1](physics-9702-course-map.md#open-academic-decisions) remain.

## Rollback

Revert the PR. Unused device storage is harmless. Question reports exist only in local databases, in `lessonreports`.

## Next

[Phase 5](physics-9702.md#phase-5--make-tomorrow-useful). Smallest first PR: save finished sets to an account, using the submission ID that already makes each attempt unique.
