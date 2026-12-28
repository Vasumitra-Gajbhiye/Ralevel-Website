# Physics 9702 · Phase 6 staff review

Handoff for [Phase 6](physics-9702.md#phase-6--give-reviewers-a-production-workflow). Staff can write, preview, review, correct, restore and hide every lesson section and question. AI can draft for one approved section, and can never publish. No migrations, production access or production data writes, and no AI credits used.

![A corrected solution compared with the one sent back](physics-9702-review/diff-1440.png)

More: [Review list](physics-9702-review/review-1440.png) · [Send back](physics-9702-review/send-back-1440.png) · [Coverage](physics-9702-review/coverage-1440.png) · [Editor](physics-9702-review/editor-1440.png) · [Reports](physics-9702-review/reports-1440.png) · [AI drafts](physics-9702-review/drafts-1440.png) · Mobile: [Review list](physics-9702-review/review-390.png) · [Item](physics-9702-review/item-390.png)

## What ships to whom

Everything needs `PHYSICS_9702_PILOT=local` in development. A production build ignores the variable: the new routes are off, the pilot lessons and questions aren't served, and no admin link appears. **Nothing changes for students or staff when this merges.**

## Changed routes

| Route | What it does |
|---|---|
| `/admin/courses/physics-9702` | Review: what is waiting, sent back, approved, or everything |
| `…/question/2.1/p21-swimmer`, `…/section/2.1/motion-graphs` | One item: what changed, the student's view, checks, history, and the decision |
| `…/edit`, `…/new?topic=2.1` | Editor with a live preview, saved drafts and unsaved text kept in the browser |
| `…/preview/…` | The student's page for any version. Staff only |
| `…/coverage` | What each syllabus point still needs, and time spent reviewing |
| `…/reports` | Mistakes students reported, with the version they saw |
| `…/drafts` | Start, pause and stop AI drafting, and see what went wrong |
| `…/map` | The course map, moved from the first page |
| `POST /api/admin/courses/{items,preview,reports,drafts}` | Staff actions |
| `/api/agent/v1/courses/mcp` | Where the AI writer takes work and hands it in |
| Lessons, practice, search and Dashboard | In the pilot, read what staff approved instead of the code files |

## Who can do what

| | Write and preview | Hide a mistake | Approve, send back, restore, start AI |
|---|---|---|---|
| Course staff | Yes | Yes | No |
| Owner or admin (new permission: Course approval) | Yes | Yes | Yes |
| AI writer | Hands in drafts only | No | No |

## Exit evidence

| Exit test | Evidence |
|---|---|
| Reject a wrong solution | A writer divided the distance instead of the displacement. The reviewer sent it back with "Wrong solution" and a note. Students kept version 1 throughout. |
| Inspect the corrected diff | Version 3 opens compared with the version sent back, one click from what students have now. |
| Approve it, then restore the prior revision | Version 3 went live. Restoring version 1 created version 4, so the history is never rewritten. |
| A later edit cannot inherit approval | The next edit waited for review while students kept the approved version. A writer trying to approve it was refused. |
| Search and caches change on publish and withdrawal | An approved sentence appeared in the lesson on the next load. Hiding the section removed it from the lesson and from search on the next load, and showing it again brought both back. |

The unit, route and local database tests pass (1,595).

Checked in Chromium:

- all staff pages and editors at 320, 390, 768 and 1440px with no sideways scrolling, and axe with no violations at 390 and 1440px
- two people on the same item: the second is told to reload, and nothing is overwritten
- unsaved text restored after a reload, and an unfinished draft saved
- signed out, student, writer and reviewer access
- the production build: no draft text in the browser files, and none of the pilot on public pages

## Dry run

The "Practice run" button plays recorded drafts through the real queue, checks and limits. No AI runs.

| Recording | What happened |
|---|---|
| Distance when the tram turns back | First draft gave the displacement. The site worked out the graph areas and refused it. The second went to a reviewer. |
| Acceleration of a puck that bounces | First draft lost a sign, and its own working repeated the mistake. Solving it without seeing the answer caught it. The second went to a reviewer. |
| What a flat velocity–time line means | Two choices were true. After three tries it was left for a person. |
| Notes for one lesson section | Checked against quick revision, then sent to a reviewer. |

The question set used 13 of its 18 allowed steps.

**Reviewer minutes.** Coverage shows them per approved syllabus point, counting only time the page is open and in use, and at most an hour a visit. The only numbers so far come from test clicks, so **there is no real estimate yet**. Ask one Physics reviewer to review Section 2.1 before planning later topics.

## How AI drafting is held back

- A reviewer must approve the notes before questions can be drafted from them, and must name the skill, the mistake to teach against and the source.
- One job at a time, 3 questions a job, 3 tries a question, 6 steps a question. It stops when 9 drafts are waiting.
- Every draft passes the automatic checks: units, tolerance, the sum behind the answer, graph areas and gradients, maths, links and repeats.
- A second run then solves it seeing only what a student sees. Any disagreement goes back.
- Pause stops new work and refuses work already under way.
- Automation has no way to approve. The rule is in the code that changes an item, not only in the pages.

## Decisions

- **Approving publishes.** There is no second step to forget. The reviewer confirms each check first.
- **Restoring makes a new version** from an old approved one. A version hidden for a mistake can't be restored.
- **Hiding covers that version and every earlier one.** Marking stops at once. Pages can show it for about five minutes more. Answers to a hidden question never count against a student.
- **The code files are the starting point.** Once staff change an item, the database copy is used, so later edits to that item's code file have no effect.
- **A version is checked again when it is approved or restored**, because something it links to may have changed.
- **Reviewers may approve their own work.** The page warns them and the history records it. Say if a second person should be required.

## Review locally

```sh
pnpm install && pnpm db:up
# apps/website/.env.local must point at local Mongo (27027) with development Clerk keys.
cd apps/website
PHYSICS_9702_PILOT=local REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false \
  pnpm exec next dev --webpack -H localhost -p 3220
```

Sign in as an owner or admin. `pnpm dev:grant-role` gives a local account a role.

1. Open `/admin/courses/physics-9702`, choose a question and press **Edit**. Put a mistake in the solution and send it for review.
2. Press **Ask for changes**. Fix it in the editor and send it again.
3. Read what changed, approve it, then restore version 1 from **History**.
4. Approve the "Motion graphs" notes, then start a **Practice run** in **AI drafts**.

To start again, empty `courseitems` and `coursedraftjobs` in the **local** database.

```sh
pnpm lint && pnpm typecheck && pnpm test
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run
```

## Known limits

- **Not checked:** a real Clerk sign-in. Staff journeys used made-up accounts in a throwaway copy. Also not checked: Safari, Firefox, a physical phone or a screen reader.
- No Physics reviewer has used it yet.
- **No real AI has drafted anything.** The endpoint is tested, but nothing is scheduled to call it.
- The site makes the writing and checking runs use different IDs, but can't prove they are separate AI sessions. A person still has to approve.
- Practice runs put drafts in the real review list, labelled "AI draft". Discard them or send them back.
- In the pilot, guests' practice now needs the database.
- Figures and glossary words are still added in code.
- **Before this opens to staff in production:** create the two new collections as part of a planned release, and decide who gets Course approval.

## Open academic decisions

- Every 2.1 lesson section and all 39 questions still need a Physics reviewer. This is now the place to do it.
- Coverage calls a syllabus point ready when its notes, worked example, lesson check, practice and later-day question are all approved. A reviewer should say whether that is the right bar.
- The open points from [Phase 4](physics-9702-practice.md#open-academic-decisions) remain.

## Rollback

Revert the PR. The code files still hold the first version of everything, so lessons and practice go back to them. The new collections (`courseitems`, `coursedraftjobs`) exist only in local databases, and nothing else reads them. To undo one item, use Restore or Hide.

## Next

[Phase 7](physics-9702.md#phase-7--finish-kinematics-and-test-the-experience). Smallest first PR: act on one Physics reviewer's decisions for Section 2.1, and record the real minutes per syllabus point.
