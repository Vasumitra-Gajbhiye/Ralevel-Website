# Exit check for Phases 2 to 5

Checked on 27 December 2026, starting from `integration/interactive-notes` at `fa770a8`. Fixes are on `notes/phase-2-5-exit-check`.

## Verdict

**`integration/interactive-notes` is not safe to merge to `main` as it was.** The production build failed, and once it built, the live 2.1 lesson would have looked different (figures much larger on a desktop screen). Both are fixed on this branch.

Before merging to `main`, which deploys at once:

1. This branch is reviewed and merged into the integration branch.
2. The "website image" CI job passes on the pull request to `main`. The Docker image has not been built.
3. Someone approves one item through the real staff pages, signed in with Clerk. This was not tested.
4. The owner accepts what is still unchecked: the syllabus points of 31 AS topics, the seven 2.1 redraws awaiting review, and the database tests, which were not run.

`COURSES_AGENT_KEY` only needs to be set when drafting should start. Without it the MCP server answers 401. The queue starts paused.

## Check 1: production build

Built from an exported copy of the branch with placeholder settings, and run as standalone output on Node 22.23.1.

- **Failed at first.** `tools/figures/kit/type.mjs` read its glyph files with `new URL`, which the bundled build cannot do. Fixed by importing them.
- After the fix the build passed. A temporary route (since removed) drew a notes figure and a question figure, as SVG and PNG, inside the built server.
- The 2.1 lesson index and part pages returned 200 with their figures. The approved figure address returned SVG.
- A build using only the files `Dockerfile.website` copies also passed. The glyphs are now in the server chunks, so the glyph tracing entry in `next.config.mjs` and the `tools/figures` copy into the Dockerfile's runner stage are probably no longer needed. That was not tried, and both are left in place. The copy into the builder stage is still needed.

## Check 2: browser

Looked at 1440px and 390px, against a disposable local database. Dark was tried by forcing the class: the site never turns it on, and lesson text is unreadable that way on `main` too.

- **Widget gallery** (11 samples): no overflow or hydration errors. Sliders, buttons, keyboard, reset, predicting right and wrong, step-through keys, values tables and compare all worked, apart from the faults below. The only console errors came from the placeholder Clerk key.
- **A topic 3.2 lesson** with stored figures and interactive blocks: figures and widgets drew, with no overflow or placeholders.
- **A picture question in practice:** drew at both widths and marked a right answer.
- **2.1 compared with `main`** (two production builds, one database, 18 pages at both widths): after the fixes, no difference in pixels or text, both with the 2.1 records approved and with them removed (code fallback). With an approved 3.2 lesson added, the course page and `/revision-notes` differed in text only, which is expected from the new listing.

Faults found and fixed:

| Fault | File |
| --- | --- |
| Tailwind did not scan `src/lib`, where the lesson blocks now live, so their sizes were missing from the CSS. This changed the 2.1 lesson. A test now guards it. | `apps/website/tailwind.config.ts` |
| Predict first showed the answer before the guess (formula, graph and vector widgets). | `components/course/widgets/` |
| The first vector's arrow head could not be dragged, because the next arrow covered it. | `components/course/widgets/VectorBoard.tsx` |
| A plan section with nothing written showed as approved, to staff and to the MCP writer. | `lib/course/content/types.ts`, `authoring/topics.ts` |

Noted, not changed: a step-through's predict question is often the number of stages, which the stage buttons already show. The gallery's step-through shows placeholder figures, as documented.

## Check 3: one topic through MCP

Topic 3.2, written and blind checked over HTTP by an MCP client that only followed the server's instructions.

- With no key or a wrong key, every call got 401. With drafting paused, nothing was handed out.
- A plan, two sections (a stored figure, a graph widget, a formula widget with a prediction) and ten questions (one with a figure) were written. A second run blind checked them and agreed on all.
- Before approval, no draft text showed on the student pages of a production build. The part page and draft figures returned 404.
- Everything was then approved with the staff workflow functions. The new lesson showed at its topic address after a server restart. The restart was needed only because approval ran from a script, which cannot clear the server's cache.
- A legacy `Topic` record for 3.2 did not exist in the disposable database, so one was created there.

The writer used about 61,000 estimated tokens of its 160,000 limit. Most of the extra went on eight more questions, because blind checks start only when every required question exists.

Fixed, so a writer no longer has to guess:

- The figure canvas size and coordinates were not stated.
- The prediction error did not say how to answer it.
- Section instructions did not point to the figure instructions.
- A figure receipt did not give the figure's `id`.
- Quick revision's minimum of three points, and the rule that the right choice has no reply, were not stated.
- A units error was shown in lower case, so `N` read as `n`.
- A sum error did not say to give the unrounded value and set the figures.
- The blind answer shapes were not described.

Still awkward:

- The figure checker rejected a label just above an arrow tip that looked clear, and its messages use code names such as `tag()`.
- Its space rules are strict.
- `until` is a raw number of milliseconds.
- Example replies are large (about 18,000 characters for a section).
- The checker's instructions begin with a writing rule that does not apply.
- The SDK's error for a badly shaped answer is still only "Invalid input".

## Not checked

- The staff pages, in a browser or with Clerk.
- A real AI writing run without a person, and `COURSE_DRAFT_BUDGET`.
- The Docker image.
- Database tests (`*.db.test.*`).
- How the new collections and indexes behave on production. No migration was run.

## Screenshots

In [`physics-interactive-notes-exit-check/`](physics-interactive-notes-exit-check/). The practice and widget shots were taken on the development server before the Tailwind fix.

## Commands run at the end

| Command | Result |
| --- | --- |
| `pnpm typecheck` | Passed, after removing stale generated types left by a temporary page |
| `pnpm lint` | 0 errors, 25 warnings |
| Vitest: `src/lib/course`, `src/app/api/agent`, `src/components/course` | 1,442 passed |
| `pnpm test:figures` | 44 passed |
