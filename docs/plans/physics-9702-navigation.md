# Physics 9702 · Phase 2 navigation

Handoff for [Phase 2](physics-9702.md#phase-2--remove-the-overlap). One path from the homepage to a course, chapter and lesson. No migrations, data writes or production access.

![Physics course page](physics-9702-navigation/course-1440.png)

More: [Revision notes](physics-9702-navigation/notes-1440.png) · [Full A Level](physics-9702-navigation/full-1440.png) · [Chapter](physics-9702-navigation/chapter-1440.png) · [Course, mobile](physics-9702-navigation/course-390.png) · [Chapter, mobile](physics-9702-navigation/chapter-390.png)

## What ships to whom

The edition is source-checked but not approved, so anything that depends on it stays behind `PHYSICS_9702_PILOT=local`, which works only in development.

| Everyone | Pilot only |
|---|---|
| Navigation, Revision notes directory, breadcrumbs, resume, honest subpages, working glossary, search by lesson number, page titles and sitemap | Exam years, Full A Level view, practical papers, coverage out of the full syllabus, named 2.1 sections in search, chapter pages and lesson anchors |

With the pilot off, course pages are drawn from published Topic records and stay static.

## Changed routes

| Route | Now |
|---|---|
| Main navigation | Home · Revision notes · Past papers · Flashcards · Dashboard · More (Resources, Practice, …) |
| `/notes` | Courses first, then one search and community notes for every subject. The search is kept in `?q=`. A profile's subjects come first when board and code both match. |
| `/learn`, `/boards`, `/home` | Redirect to `/notes`. `/learn` is temporary (307) until the design is accepted. |
| `/learn/{board}`, `/learn/{board}/{level}` | Real course lists. Boards without a course say so and are not indexed. |
| `/learn/…/{subject}` | Goes to the subject's only course, otherwise 404. |
| `/learn/cambridge/as-level/physics/9702` | Course page: one main action, ordered chapters, real counts. |
| `/learn/cambridge/a-level/physics/9702` | Pilot. Full A Level, AS first. Lessons keep their one `as-level` address. `a2-level` leads here. |
| `…/{chapter}` | One main action, lessons with named sections, chapter guide in folds. |
| `…/{chapter}/{topic}` | Unknown lessons are now real 404s. Anchors, canonical URL, remembers the place on this device. |
| Diagrams, solved questions, theory, MCQ and flashcard subpages | Real material when it exists. Otherwise a clear "not available yet" page with a way back, not indexed. The hardcoded samples are gone. |
| `?syllabus=` with exam years we don't have | Says so. It never shows another edition. |

`src/lib/course/legacy-routes.ts` has the full matrix.

## Exit evidence

| Exit test | Evidence |
|---|---|
| 2.1 in at most three actions | Chromium: Home → Revision notes → AS Level → 2.1, three clicks. Later visits remember the level, so there is no second choice. |
| 2.1 in one search selection | `9702 velocity time graph` + Enter opens `#motion-graphs` below the header. `9702 2.1`, `suvat` and `projectile` also lead to 2.1. |
| Board chosen once | Nothing between Revision notes and 2.1 asks for a board. |
| History papers and other subjects | `/resources/history#papers`, `/past-papers`, `/flashcards/physics`, `/mcq-practice` and `/resources` load. A crawl of 90 internal links found none broken. |

Also checked in Chromium: Back restores search, open chapters and scroll; resume on Home, course and chapter; keyboard use of chapters and exam years; 320, 390, 768 and 1440px and 200% zoom without sideways scrolling; no-JavaScript reading; no console errors.

A production build with the pilot variable set confirmed production ignores it: no edition details appear, course, chapter and lesson pages are prerendered, and private pages are not in the sitemap.

## Decisions

- **Resume is device-local.** The last lesson and section per course live in `localStorage`. Opening a lesson never counts as reading it.
- **All / In progress / Review filters and read counts are left out** until Phase 5 can save progress. Showing them now would mean invented numbers.
- **Legacy chapter MCQs and flashcards** are linked only with the pilot off, and only where real ones exist. In the pilot they wait for reviewed mapping in Phase 4.
- **A dashboard row that stands for two boards** links to community notes instead of guessing a course.
- `glossary_term_searched` is no longer sent to PostHog, because the glossary now filters as you type.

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

Fixtures are in `src/lib/course/__tests__/fixtures.ts`; the database suites create and remove their own records.

## Known limits

- **Signed-in journeys were not checked in a browser.** Profile matching, exam-year notes and Dashboard links are covered by unit tests only.
- Checked in Chromium only. No Safari, Firefox, physical phone or screen reader.
- Only chapter 1 has a chapter guide in local data, so other chapter pages show lessons alone.
- No code clears the `curriculum` cache tag when a Topic is edited. Changes appear when the cache expires (an hour for lists, a day for pages), as before.
- "9702 questions" has nothing to find until Phase 4.

## Open academic decisions

The three from [Phase 1](physics-9702-course-map.md#open-academic-decisions) remain: approve the edition and nine 2.1 outcomes, approve the five sections, and decide on the flashcard outline snapshot. Students see none of it until they are approved.

## Rollback

Revert the PR. No data needs cleaning. `/learn` is a temporary redirect, so browsers don't keep it. Unused device storage (`ralevel.courseReading`, `ralevel.coursePathway`) is harmless.

## Next

[Phase 3](physics-9702.md#phase-3--build-the-lesson-students-would-choose-to-use). Smallest first PR: the reader shell for 2.1 (section list, quick view and next-lesson footer) using the anchors that now exist. The velocity–time graph can follow on its own.
