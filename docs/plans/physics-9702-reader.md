# Physics 9702 · Phase 3 reader

Handoff for [Phase 3](physics-9702.md#phase-3--build-the-lesson-students-would-choose-to-use). Lesson 2.1 as a full reader, with quick revision and a velocity–time graph. No migrations, production access or production data writes.

![Lesson 2.1](physics-9702-reader/lesson-1440.png)

More: [Graph](physics-9702-reader/graph-1440.png) · [Two graphs](physics-9702-reader/compare-1440.png) · [Quick revision](physics-9702-reader/quick-1440.png) · [End of lesson](physics-9702-reader/footer-1440.png) · [Graph, mobile](physics-9702-reader/graph-390.png) · [Sections, mobile](physics-9702-reader/sections-390.png) · [Quick revision, 320px](physics-9702-reader/quick-320.png)

## What ships to whom

| Everyone | Pilot only (`PHYSICS_9702_PILOT=local`, development) |
|---|---|
| New end of every lesson: Mark as read, flashcards, previous and next lesson, even across chapters. "Read" ticks in the course outline. | The 2.1 reader, quick revision, graph, saved sections and issue reports |

The 2.1 text is an original draft. **No Physics teacher has checked it**, and the page says so. A production build contains none of it.

## Changed routes

| Route | Now |
|---|---|
| `…/kinematics/equations-of-motion` | Pilot: the reader. Otherwise the existing notes and the new lesson end. |
| `…?view=quick#equations` | Pilot: quick revision. Switching view, Back, Forward and Resume keep the section. |
| `/dashboard` | Saved sections, when there are any. |
| `POST`, `DELETE /api/learn/reports` | Pilot: send or withdraw an issue report. 404 otherwise. |
| `/admin/courses/physics-9702` | Pilot: lists reported issues. |

## Exit evidence

| Exit test | Evidence |
|---|---|
| Explain slope and area | Predict, check, then switch Area and Gradient on one graph. Each wrong answer names its own mix-up. |
| Compare two graphs | Graph A stays put while graph B changes. One line says what matches and what differs. |
| Quick revision and back | Chromium: `#equations` → quick → Explain this → `#equations`. |
| 320px, reduced motion, no dragging | Chromium at 320px by tapping only. No sideways scrolling with every fold open. |

Checked in Chromium:

- 320, 360, 375, 390, 640 (200% zoom), 768 and 1440px, and larger text
- no JavaScript, blocked storage, failed and rate-limited reports
- drag, slider keys and buttons
- focus on opening and closing the section list
- axe on both views, no problems found

The production build passes with the pilot variable set. It ignores the variable, contains no draft text and answers 404 for reports. The graph is its own 6 KB (gzip) file.

## Decisions

- **Lessons live in code** (`src/lib/course/lessons`), served only from the server. Phase 6 can move them to the database behind staff review. Raise `revision` with every change once the lesson is live.
- **Saved sections, read marks and reading position stay on the device.** Accounts come in Phase 5. "Read" is the student's own mark, never a guess.
- **Reports hold no name, account or IP address.** A student can withdraw one straight after sending it.
- **The graph uses whole numbers**, so every value can be reached with a button. Rounded results show ≈.
- **One new figure** compares displacement, velocity and acceleration for one journey. The syllabus asks for all three.

## Review locally

```sh
pnpm install
# apps/website/.env.local must point at local Mongo (27027) with development Clerk keys.
cd apps/website
PHYSICS_9702_PILOT=local REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false \
  pnpm exec next dev --webpack -H localhost -p 3217
```

```sh
pnpm lint && pnpm typecheck && pnpm test
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run
```

Fixtures are in `src/lib/course/__tests__/fixtures.ts`. The database suites remove their own records.

## Known limits

- **Not checked:** Safari, Firefox, a physical phone, a screen reader, or the admin report list in a signed-in browser.
- No student has tried it yet. The exit test shows it can be done, not that it teaches well.
- Only 2.1 uses the reader. Every other lesson keeps the old notes layout.
- There is no worked example for a launch at an angle.
- **Before reports open to students:** add indexes for `publicId` and `course` + `createdAt`, and review the rate limit. It counts by network address, so a whole school shares 20 reports in 10 minutes.

## Open academic decisions

- A Physics reviewer needs to approve the 2.1 text, worked answers and figures. An independent AI check found mistakes that are now fixed. It doesn't replace a teacher.
- The three from [Phase 1](physics-9702-course-map.md#open-academic-decisions) remain.

## Rollback

Revert the PR. Unused device storage is harmless. Reports exist only in local databases, in `lessonreports`.

## Next

[Phase 4](physics-9702.md#phase-4--build-a-short-complete-practice-session). Smallest first PR: one reviewed question after Motion graphs, using the graph and the feedback pattern that now exist.
