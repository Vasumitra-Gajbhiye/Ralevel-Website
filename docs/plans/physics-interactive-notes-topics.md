# Topics as data (Phase 2)

This records what Phase 2 built for [Interactive notes at scale](physics-interactive-notes.md), what remains, and how a new topic goes live to students.

## What was done

- **Storage and workflow for `plan` and `figure`**: `ITEM_KINDS` and `ActiveItemKind` now include `plan` and `figure` alongside `section` and `question` (`content/types.ts`, `content/schema.ts`, `content/workflow.ts`, `content/store.ts`, `content/staff.ts`, `models/courseItem.ts`). `submit` checks the schema and matching ID. `CHECKLIST` has review confirmations for both kinds. Staff `save`/`submit` for `figure` stays blocked until the Figures track wires kit drawing.
- **Approved plans drive the course**: `withPlans` (`content/build.ts`) overrides a topic's lesson outline and question bank frame with its latest approved, unhidden plan item, and falls back to code definitions when no plan has been approved or hidden. Topic 2.1 is seeded as a `plan` item from its code files (`content/seeds.ts`) with its approval still pending, so it keeps running from its code fallback until approved. `servedRevisions` only ever serves the latest approved, unhidden plan revision to students. Hiding a plan withdraws both the lesson and its bank.
- **Every live read path uses approved plans**: `liveCourse` feeds `read.tsx`, `catalogue.ts`, `server.ts`, `practice/page.tsx`, `api/learn/reports/route.ts` and `lib/study/sync-server.ts`. Staff pages and drafting use `plannedCourse` (`content/store.ts`). `listItems` and `getItem` supply blank version-0 section items for every section named in an approved plan so writers can start immediately.
- **Plan validation and automatic checks**: `checkPlan` (`content/plan-checks.ts`) is a pure function returning `Finding[]`. It checks that:
  - `plan.topicId` matches an AS topic with syllabus points;
  - `plan.points` matches the edition's points verbatim and includes every point with no duplicates;
  - every syllabus point is covered by at least one section;
  - section and part IDs are unique, do not clash with `TAKEN_ADDRESSES` or start with `check-`, and are preserved across approved revisions;
  - part titles warn/block multi-task titles;
  - evidence entries point at a section that covers the point;
  - skill and misconception IDs are unique, every skill belongs to a section and has a reserve slot, skill IDs are preserved across approved revisions, and `smaller` entries have exactly one right choice;
  - check sections and parts exist, every check names a `part`, `after` or `from` block, and check/reserve question IDs do not clash.
  `checkBody("plan", ...)` also rejects skill IDs already used by another topic.
- **Staff topic selection and plan review**: the review list (`/`), coverage (`/coverage`), drafts (`/drafts`) and map (`/map`) pages under `/admin/courses/physics-9702/` accept `?topic=<id>`. The item page (`/[kind]/[topicId]/[ref]`) opens `plan` and `figure` records, shows automatic findings and diffs, embeds `PlanEditor` for submitting plan JSON, and gates approve/send-back/restore/show on `course-review`. No `TODO(phase-2)` notes remain.
- **Lesson replacement rule**: `read.tsx` keeps requiring a published legacy `Topic` record at the address. A topic whose plan and sections are approved renders the new interactive lesson at that address; a topic without them keeps the older one-page notes. No code path assumes topic 2.1 beyond `courseSettings.model` (used as the default on staff views and recorded practice runs).
- **AS units for number questions**: `lib/course/practice/units.ts` covers `N`, `kg`, `g`, `J`, `kJ`, `W`, `kW`, `Pa`, `kPa`, `N m`, `kg m s⁻¹`, `N s`, `m³`, `kg m⁻³`, `Hz`, `nm`, `μm`, `mm`, `cm`, `m`, `km`, `°`/`degrees`, `rad`, `V`, `mV`, `A`, `mA`, `Ω`, `kΩ`, `C`, `%` and `unitless`, with SI prefix conversions, rounding precision kept in the entered unit (`grade.ts`), `nm` (nanometre) kept distinct from `N m` (moment), `shownUnit` recognition and strict KaTeX rendering (`findings.test.ts`, `grade.test.ts`).
- **Coverage for any topic**: `pointCoverage` (`content/coverage.ts`) evaluates the per-point minimum (explanation, quick revision point, worked/visual example, check, two practice questions, one reserve) against the approved plan and `evidence` (or single-point sections when `evidence` is omitted).
- **AS syllabus points**: all 32 AS topics (145 points) are present in `lib/course/editions/physics-9702-2025-2027.ts`. Topic 2.1 is `source-checked`; the other 31 are marked `aiTranscribed` (`unverified`) and still await human verification against the Cambridge syllabus.

## What is left

- A person still needs to verify the 31 AI-transcribed AS topics (145 points total across AS) against the official 2025–2027 syllabus PDF and its update notice, then update their `pointsReview` status.
- A2 chapters (12–25) have no syllabus points yet (out of scope for Phase 2).
- `PlanEditor` submits directly (`action: "submit"`); adding a separate save-draft control is optional later.
- Figure drawing, storage and picture rendering are built: see [Figures as data](physics-interactive-notes-figures.md).
- The Notes MCP tools (`check_plan`, `submit_plan`, queue, etc.) belong to the Notes MCP track and can call `checkPlan`, `readyBody`, `changeItem` and `plannedCourse` directly.
- Rehearsal scripts under `lib/physics9702/rehearsal/` remain tied to the 2.1 pilot by design.

## How a new topic becomes visible to students

1. **Ensure the syllabus points exist** in `lib/course/editions/physics-9702-2025-2027.ts` and that a published legacy `Topic` document exists in MongoDB at the topic's route address (`board`, `level`, `subject`, `code`, `chapterSlug`, `slug`, `topicId`).
2. **Draft and submit a plan**: open `/admin/courses/physics-9702?topic=<id>`, click **New plan**, paste the `TopicPlan` JSON (copying `points` verbatim from the edition), explain what changed, and send it for review. `checkPlan` runs automatically and blocks any problem.
3. **Approve the plan**: a reviewer with `course-review` opens `/admin/courses/physics-9702/plan/<id>/<id>`, checks the JSON and automatic findings, confirms the checklist, and clicks **Approve**. This unlocks blank section items for every section in the plan and enables question creation for the topic's skills.
4. **Write and approve every section**: open each section from the review list (under the topic filter), draft blocks matching the approved plan's `parts` (goal IDs) in order and any block anchors referenced by `checks`, add quick revision points, and submit. A reviewer approves each section.
5. **Write and approve questions** (optional for the lesson text to switch over, required for checks and coverage): create questions for each skill, covering the checks placed in the lesson, two practice questions per syllabus point, and one reserve question per skill. A reviewer approves each question.
6. **Check coverage and live view**: open `/admin/courses/physics-9702/coverage?topic=<id>` to verify every point meets the minimum. Once the plan and all its sections are approved (and the legacy `Topic` row is published), `readTopic` serves the new interactive lesson at the topic's existing URL. Hiding the plan or a required section immediately falls back to the older one-page notes.
