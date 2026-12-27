# Interactive notes contracts

Paths below start at `apps/website/src/lib/course`. [Topic 2.1](physics-interactive-notes-model-topic.md) is the worked model.

## Data boundaries

- `settings.ts` holds the course key, pilot identity, staff slug, wording, model topic and topic list from a supplied edition. The current staff routes stay under `/admin/courses/physics-9702`.
- `content/types.ts` maps `ItemKind` to `ItemBodies`. `ITEM_KINDS` and `ActiveItemKind` now cover `section`, `question`, `plan` and `figure`. Use `Item<"plan">` and `Item<"figure">` when narrowing a record.
- Item IDs come from `itemId(course, kind, ref, topicId)` in `content/seeds.ts`:
  - `plan`: `${course}:plan:${topicId}` (its `ref` must equal `topicId`, e.g. `3.1`).
  - `section`: `${course}:section:${topicId}:${ref}` (its `ref` is the section ID).
  - `question`: `${course}:question:${ref}` (`ref` is unique across the course).
  - `figure`: `${course}:figure:${ref}` (`ref` is unique across the course).
- Storage and workflow (`content/store.ts`, `content/workflow.ts`, `content/staff.ts`):
  - `getItem` and `listItems` return stored items plus code seeds. `listItems` also supplies blank `section` items (version 0) for every section named in an approved plan, and `getItem` does the same for a single section so drafting can start without a separate seed step.
  - `changeItem` enforces `ref === topicId` for `plan`, validates `topicId` ownership for shared `question`/`figure` refs, and expires `courseTag(course)` whenever `liveRevision` or `hiddenUpTo` changes.
  - `submit` validates `plan` and `figure` bodies with `bodySchema(kind)` and checks that the body ID matches `item.ref` (`body.topicId` for `plan`, `body.source.id` for `figure`).
  - `runAction` allows creating a new `plan` for any AS topic in the edition and creating a new `question` for any topic with a bank frame (approved plan or code fallback). Direct staff `save`/`submit` for `figure` is refused until the figure kit draw flow calls the store.
- Loading plans:
  - Students: always read through `liveCourse(entry)` in `content/live.ts`. It calls `buildLive` → `withPlans`, which replaces a topic's code lesson plan and bank frame with its latest approved, unhidden plan revision. Unapproved and code-seeded plan revisions are never served (`servedRevisions` returns only the latest approved unhidden revision for `plan`). Hiding an approved plan removes both its lesson and its bank frame from students.
  - Staff: call `plannedCourse(entry, items)` in `content/store.ts` when working with drafts, checks, coverage or editors so they read the same approved outline. Use `approvedPlan(item)` when you need a single topic's approved `TopicPlan`.
  - Automatic plan checks live in `checkPlan(plan, topic, previous?)` in `content/plan-checks.ts` (pure function returning `Finding[]`). `checkBody("plan", ...)` runs it and also checks that skill IDs do not clash with other topics.
- `content/plan.ts` defines `TopicPlan` and `topicPlanSchema`. Parts use goal IDs. Checks are grouped by section. Use `part` to name the intended page and `after` for an exact block within it. Preserve `from` when a check moved between revisions. Reserves and smaller steps are keyed by skill. The item carries the course and approval history.
- `content/figure.ts` separates `figureSourceSchema` from `figureRecordSchema`. The source contains the ID, brief, accessible description and ordered kit parts. The server derives Desk ink (`desk-ink`) for notes and Two-ink plate (`two-ink-plate`) for questions. Only it supplies SVG and the source revision. Keep the question brief's answer list private. A `picture` in `questions/types.ts` and `content/schema.ts` pins a question or choice to a figure item by `{ id, revision }`. Picture editing, rendering and resolution are pending.
- `lessons/blocks/interactive/index.ts` defines the JSON envelope, prediction and widget contracts. The four kit widgets are registered through the block registry.

## Authoring (Notes MCP)

The route is `/api/agent/v1/courses/mcp` (stateless Streamable HTTP, bearer `COURSES_AGENT_KEY`). `content/mcp/server.ts` is transport only. Every rule is in `content/authoring/`, and the [owner's guide](../guides/notes-duet.md) covers setting it up.

- `queue.ts` works out each topic's stage and tasks from the stored revisions: plan, a person's approval, sections, questions, blind checks. Leases and per-run limits are here.
- `jobs.ts` keeps one queue record and one record per run in the `coursedraftjobs` collection. A run record holds its events, check tickets and receipts. The queue starts paused.
- `validate.ts` is the dry run. It calls `bodySchema`, `checkBody` (which runs `checkPlan` for plans and the widget checks for sections), renders every formula with KaTeX and compares wording with `alike.ts`.
- `widgets.ts` is the calculator (`lib/course/calc`, with data-sheet constants), the widget preview and the gallery samples.
- `figures.ts` is the only unwired part. `figureKit()` must return `drawFigure(source) → { svg, png, findings }` and `saveFigure({ course, topicId, actor, source, version, note }) → Item<"figure">`, which stores a draft only. Until then both tools answer "Figures are not available yet".

Saving goes through `changeItem` and `submit`, so an agent can only create a version waiting for review. Blind results are stored on the revision they checked.

## Add a block

1. In `lessons/blocks/<kind>/index.ts`, export a default `defineBlock` with a strict object schema, literal kind and optional anchor ID. Give it an editor order, name, hint, partial draft reader, title, checks and revision fields. Reading an empty object must produce a fresh blank draft. Use `clean` and `previewGap` when needed. See `example`.
2. Add default components in `View.tsx` and `Form.tsx`, typed with `ViewProps<Kind>` and `FormProps<Kind>`. The section owns anchors and placement. Keep draft text and answer banks out of these imports.
3. Add one re-export under the kind's exact name in each of `definitions.ts`, `renderers.ts` and `editors.ts`. This keeps the data layer independent of React and the reader independent of staff forms. The union, Zod dispatch and picker follow automatically.

## Add a widget

In the interactive folder, add a strict settings schema to `widgetSettings` and its entry to `widgets`. Supply checks and a text equivalent, then register a separate client component under the same key in a map typed as `WidgetRenderers<typeof widgetSettings>`. Include keyboard controls and a values table. Use the calculator for expressions and derive prediction answers. Before registering the interactive block, narrow its settings by widget kind to the enabled schemas. The common JSON envelope alone cannot validate a widget.

## Parallel work

| Track | Owns | Leave to the other tracks |
| --- | --- | --- |
| Topics | Plan, settings, staff topic selection, units, approved plan lookup and shared storage dispatch | Figure drawing, widget code and MCP tools |
| Figures | Figure source and records, kit adapter, existing figure folder, question and choice picture support | Plan loading, widget registration and MCP tools |
| Widgets | Interactive folder (`formula-explorer`, `graph-explorer`, `vector-board`, `step-through-figure`, `samples.ts`), calculator (`lib/course/calc`), gallery (`/admin/courses/physics-9702/widgets`) and the three block registration lines | Existing figure contract, item storage and MCP transport |
| Notes MCP | Agent routes, queue, instructions and calls to the other tracks' exported contracts | Block registries, schema copies, storage rules and publication |

Coordinate activation of new item kinds through the topics track so only one branch changes shared store and workflow dispatch. Keep the current graph available until its replacement covers its behaviour. Draft lesson and question modules stay server-only.
