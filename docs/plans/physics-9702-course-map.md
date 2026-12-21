# Physics 9702 · Phase 1 course map

Handoff for [Phase 1](physics-9702.md#phase-1--make-the-syllabus-the-common-reference). One verified-ready course map, edition and URL contract. No student-facing page changes except numeric topic order. No migrations, data writes or production access.

## What exists now

| Piece | File under `apps/website/src/lib/course` | Contract |
|---|---|---|
| Identity | `ids.ts` | Course key `cambridge/physics/9702/2025-2027`. Point key adds stage and point, e.g. `…/2025-2027/as/2.1.3`, so editions never share a key. IDs sort by integer segment. `CAIE`/`CIE`/`Cambridge` → `cambridge`; bare `Edexcel` is ambiguous and maps to nothing. `AS`/`as-level` → AS stage, `A2` → additional stage, `a-level` → full pathway. |
| Edition | `editions/physics-9702-2025-2027.ts` | 25 chapters, 76 topics, AS = 1–11 (Papers 1–3), additional = 12–25 (Papers 4–5). The nine 2.1 outcomes as paraphrased summaries. Every status is explicit: nothing is `approved`, and the edition is not student-selectable. |
| Associations | same file | Frozen route slugs for the 32 published AS topics, the 2.1 section plan, the legacy-heading map, the one known chapter-guide slug mismatch, and an empty list of approved flashcard outline snapshots. |
| Registry | `registry.ts` | One default edition per course. A URL without `?syllabus=` means the default; an unknown or malformed value resolves to nothing rather than a nearby edition. |
| URLs | `urls.ts` | `lessonUrl`, `courseUrl`, `chapterUrl` build on the existing `/learn` helpers. `?syllabus=` appears only for a non-default edition or when the student arrived on an explicit one. `?view=quick` and `#section` survive. `parseLessonUrl` accepts same-site lesson paths only. |
| Adapter | `adapter.ts` | Course tree per pathway, lesson resolution, question-to-point and flashcard-to-point joins. Pure and deterministic. |
| Server reads | `server.ts` | `getCourseTree`, `getLesson`, `getLinkedAssets`, `getAvailability` are cached by edition and tagged `curriculum` plus `course:<key>`. `getCourseReport` is staff-only and uncached. No lesson body is read to draw a course list. |
| Staff report | `report.ts` | Unmapped and inconsistent material, grouped and ordered. Never includes lesson text, stems, answers or accounts. |
| Route matrix | `legacy-routes.ts` | Every `/learn`, `/notes` and practice route with its data source, known issues, decision and owning phase. A test fails if a new `/learn` page is not listed. |

### 2.1 stable anchors

| Anchor | Section | Outcomes | Legacy headings |
|---|---|---|---|
| `#quantities` | Describing motion | 2.1.1 | Key Quantities · Definitions and Relationships |
| `#motion-graphs` | Motion graphs | 2.1.2–2.1.5 | Graphical Representation · Determining Quantities from Graphs |
| `#equations` | Equations for uniform acceleration | 2.1.6, 2.1.7 | Equations of Uniformly Accelerated Motion · Derivation of Equations |
| `#free-fall` | Free fall and measuring g | 2.1.8, 2.1.7 | Free Fall · Experimental Determination of g |
| `#projectiles` | Motion in two directions | 2.1.9 | Motion in Perpendicular Directions |

The repeated "Equations of motion" title heading is recorded as intentionally unmapped. Any new heading in the legacy body appears in the staff report.

## Exit evidence

| Exit test | Where it is proven |
|---|---|
| A title change keeps saved links and attempts | `urls.test.ts` and `adapter.test.ts` rename every chapter, topic and section; URLs, anchors and point keys are unchanged. Attempts do not exist until Phase 4; they will key on point keys and section IDs, which never derive from titles. |
| 2.10 sorts after 2.9 | `ids.test.ts`, `adapter.test.ts` with shuffled records, and `server.db.test.ts` through the existing `getSubjectTopics` and `getTopicPageData` loaders. `/learn/cambridge/as-level/physics/9702` now lists chapter 10 after 9. |
| Matching numbers cannot exchange questions | `adapter.test.ts`: a 2028–2030 mapping for `2.1.3` never lands on the 2025–2027 point, in either direction. |
| A withdrawn card loses its link | `adapter.test.ts`: cards count only through an approved snapshot at the frozen outline revision and years, and only while `getSubjectPointCards` still returns them (it already drops edited and withdrawn cards). A resubmitted outline also unlinks. |

## Evidence and decisions

- The chapter and topic list and the nine 2.1 outcomes were compared with the official 2025–2027 syllabus, Version 2 (October 2026), printed pages 16–39. Its update notice changes only a weblink on page 63. The 2028–2030 syllabus has the same numbering and identical 2.1 wording. Status: **source-checked, awaiting a Physics reviewer**.
- Associations live in a reviewed TypeScript module rather than a new collection. Changes go through pull-request review, need no migration and roll back with a revert. Phase 6 can move them into a staff-editable store.
- `OutlinePointCards` gains `revision` and `years` (additive). No other flashcard behaviour changes.
- Legacy MCQs, the chapter guide and the 44 additional-stage topics stay reachable and unclaimed. Nothing is marked verified.

## Review locally

```sh
pnpm install
# apps/website/.env.local must point at local Mongo (27027) with development Clerk keys.
cd apps/website
PHYSICS_9702_PILOT=local REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false \
  pnpm exec next dev --webpack -H localhost -p 3217
```

- `http://localhost:3217/admin/courses/physics-9702` — the staff course map (sign in as owner, admin or resource staff). Try `?pathway=a2` and `?pathway=full`.
- `http://localhost:3217/learn/cambridge/as-level/physics/9702` — chapter order fix.
- Without `PHYSICS_9702_PILOT=local` the course map shows an off notice and reads nothing.

```sh
pnpm lint && pnpm typecheck && pnpm test
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm --filter @ralevel/website exec vitest run
```

## Open academic decisions

1. Approve the edition structure and the nine 2.1 point summaries, naming the reviewer and reference.
2. Approve or change the five 2.1 sections and the heading map. Outcome 2.1.7 is taught in both `#equations` and `#free-fall`; confirm which is primary.
3. Decide whether to freeze the approved CAIE AS outline for 2025–2027. It covers only 7.1 and 8.1 points today, so freezing it links no 2.1 cards.

## Known limits

- No student-facing route consumes the adapter yet. Phase 2 wires navigation and Phase 3 the reader.
- The staff page was checked in Chromium at 1280px and 320px through an unguarded local copy, not signed in through Clerk.
- The local chapter guide has two documents for 9702 and A Level chapter slugs from an older syllabus order. They are reported, not fixed.

## Rollback

Revert the PR. No data, indexes or caches need cleaning; the `course:<key>` cache tags expire on their own.

## Next

[Phase 2](physics-9702.md#phase-2--remove-the-overlap): use `getCourseTree` and the URL helpers for the Notes directory, course and chapter pages, act on the route matrix decisions, and keep non-Physics journeys intact.
