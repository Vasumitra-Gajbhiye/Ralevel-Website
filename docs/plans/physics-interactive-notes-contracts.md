# Interactive notes contracts

Paths below start at `apps/website/src/lib/course`. [Topic 2.1](physics-interactive-notes-model-topic.md) is the worked model.

## Data boundaries

- `settings.ts` holds the course key, pilot identity, staff slug, wording, model topic and topic list from a supplied edition. The current staff routes stay under `/admin/courses/physics-9702`.
- `content/types.ts` maps `ItemKind` to `ItemBodies`. Use `Item<"plan">` and `Item<"figure">` for the new records. Plain `Item`, `Body`, `ActiveItemKind` and the runtime list `ITEM_KINDS` still cover sections and questions only. Adding a schema does not enable a storage path.
- `content/plan.ts` defines `TopicPlan` and `topicPlanSchema`. Parts use goal IDs. Checks are grouped by section. Use `part` to name the intended page and `after` for an exact block within it. Preserve `from` when a check moved between revisions. Reserves and smaller steps are keyed by skill. The item carries the course and approval history.
- `content/figure.ts` separates `figureSourceSchema` from `figureRecordSchema`. The source contains the ID, brief, accessible description and ordered kit parts. The server derives Desk ink (`desk-ink`) for notes and Two-ink plate (`two-ink-plate`) for questions. Only it supplies SVG and the source revision. Keep the question brief's answer list private. A `picture` in `questions/types.ts` and `content/schema.ts` pins a question or choice to a figure item by `{ id, revision }`. Picture editing, rendering and resolution are pending.
- `lessons/blocks/interactive/index.ts` defines the JSON envelope, prediction and widget contracts. No widget is registered. The section schema still rejects interactive blocks.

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
