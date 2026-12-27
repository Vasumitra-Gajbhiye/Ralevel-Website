# Interactive widgets (Phase 4)

This document describes the four interactive widgets built for Physics 9702, how the safe calculator works, what still needs doing, and how to add a fifth widget later.

All widgets live behind the single `interactive` lesson block:

```json
{
  "id": "optional-anchor",
  "kind": "interactive",
  "widget": "<widget-kind>",
  "settings": { },
  "caption": "Short plain-English caption.",
  "predict": {
    "prompt": "Optional question answered before controls unlock.",
    "choices": [
      { "value": 10, "reply": "Reply shown when the student picks 10." },
      { "value": 6.5, "reply": "Reply shown when the student picks 6.5." }
    ]
  }
}
```

There is no supplied answer key in `predict`. Every widget computes the right answer directly from `settings` using its own maths, both in the automatic checker and on the client.

## Shared safe calculator (`apps/website/src/lib/course/calc/`)

A pure tokenizer, recursive-descent parser, and AST evaluator with no `eval`, no `Function`, and no dynamic code execution.

- **Reuses** the student practice calculator path: `apps/website/src/lib/course/practice/calculator.ts` wraps `evaluateExpression` with `{ allowVariables: false, allowConstants: false, autoCloseParens: true, maxLength: 80, angleMode: "deg" }`.
- Supports named variables, `+`, `−`/`-`, `×`/`*`, `÷`/`/`, `^`, `²`, `³`, brackets, implicit multiplication (`2x`, `2(3+1)`, `2sin(30)`), `sqrt`/`√`, `abs`, `ln`, `log`, `exp`, `sin`/`cos`/`tan` and their inverses (`asin`/`acos`/`atan`, `sin⁻¹`/`cos⁻¹`/`tan⁻¹`).
- Angles are explicit via `angleMode: "deg" | "rad"` (default `"deg"`) or explicit function suffixes (`sind`/`cosd`/`tand`, `sinr`/`cosr`/`tanr`, plus inverses).
- Built-in Cambridge 9702 data-sheet constants (`g`, `c`, `h`, `e`, `u`, `m_p`, `m_n`, `m_e`, `N_A`, `R`, `k`, `epsilon_0`, `sigma`, `G`, `pi`/`π`). Declared variables override constants when names collide (for example `k` as a spring constant or `R` as resistance).
- Safety limits: length cap, nesting depth cap (24), AST node cap (250), blocked prototype/global names, strict whitelist tokenizer.
- Formatting helpers in `calc/format.ts`: `roundSigFigs`, `formatValue`, `formatSigFigs`, `formatWithUnit`, `spokenUnit`.

## The four widgets

Shared reference samples live in `apps/website/src/lib/course/lessons/blocks/interactive/samples.ts` and are rendered at `/admin/courses/physics-9702/widgets`.

### 1. `formula-explorer`

Sliders for every input quantity, live result readout, substituted working line, optional hold-fixed toggles, presets, and a sensitivity values table.

Checks: KaTeX renders `tex` with `strict: "error"`; expression parses; every variable is declared in `quantities`; result is finite across the slider space; `min < max`, `step > 0`, `start` inside `[min, max]`, units declared; holdable/preset IDs valid; `predict` answer matches computed result at start values.

```json
{
  "id": "sample-f-ma",
  "kind": "interactive",
  "widget": "formula-explorer",
  "caption": "Resultant force equals mass multiplied by acceleration when the mass stays constant.",
  "settings": {
    "title": "Resultant force",
    "tex": "F = m a",
    "expression": "m * a",
    "quantities": [
      { "id": "m", "symbol": "m", "name": "Mass", "unit": "kg", "min": 0.5, "max": 10, "step": 0.5, "start": 4 },
      { "id": "a", "symbol": "a", "name": "Acceleration", "unit": "m s⁻²", "min": -5, "max": 10, "step": 0.5, "start": 2.5 }
    ],
    "result": { "id": "F", "symbol": "F", "name": "Resultant force", "unit": "N", "sigFigs": 3 },
    "holdable": ["m", "a"],
    "condition": "Applies to a body of constant mass.",
    "presets": [
      { "label": "Double the mass", "values": { "m": 8, "a": 2.5 } }
    ]
  }
}
```

### 2. `graph-explorer`

One or two curves defined as calculator expressions in `x` with adjustable parameters, optional gradient/area/intercept readouts, optional dynamic `xMin`/`xMax` expressions, optional compare-two-settings mode, and `rescaleRule` (`"fixed"` or `"fit"`). Reproduces straight velocity–time graphs (displacement as signed area, distance as total area, acceleration as gradient, compare mode, predict-first).

Checks: axes valid; parameters valid (`"x"` reserved); curves parse with only `x`, parameters, and constants; finite across x domain and slider combinations; stays within axes when `rescaleRule === "fixed"`; readout expressions valid; `predict` matches computed `predictTarget`.

```json
{
  "id": "sample-vt-graph",
  "kind": "interactive",
  "widget": "graph-explorer",
  "caption": "A straight velocity–time line showing displacement, distance and acceleration.",
  "settings": {
    "title": "Velocity–time graph",
    "axes": {
      "x": { "label": "Time", "unit": "s", "min": 0, "max": 6, "tickStep": 1 },
      "y": { "label": "Velocity", "unit": "m s⁻¹", "min": -8, "max": 8, "tickStep": 4 }
    },
    "curves": [
      { "id": "vt", "label": "Velocity", "expression": "u + (v_end - u) * x / T", "colorRole": "cyan", "xMin": "0", "xMax": "T" }
    ],
    "parameters": [
      { "id": "u", "symbol": "u", "name": "Start velocity", "unit": "m s⁻¹", "min": -8, "max": 8, "step": 1, "start": 6 },
      { "id": "v_end", "symbol": "v", "name": "End velocity", "unit": "m s⁻¹", "min": -8, "max": 8, "step": 1, "start": -2 },
      { "id": "T", "symbol": "T", "name": "Time taken", "unit": "s", "min": 1, "max": 6, "step": 1, "start": 4 }
    ],
    "readouts": {
      "gradient": { "at": "T / 2", "label": "Acceleration", "unit": "m s⁻²" },
      "area": { "from": "0", "to": "T", "label": "Displacement", "unit": "m", "showTotal": true, "totalLabel": "Distance" },
      "intercepts": true
    },
    "allowCompare": true,
    "rescaleRule": "fixed",
    "predictTarget": "area"
  }
}
```

### 3. `vector-board`

Cartesian board in Desk ink meaning colours (`coral`, `cyan`, `indigo`) for adding vectors tip-to-tail (`task: "add"`) or resolving a vector along standard or rotated axes (`task: "resolve"`). Vectors can be authored in polar (`magnitude`, `angleDeg`) or Cartesian (`x`, `y`) form. Arrowheads are draggable with pointer capture and have full keyboard slider +/− equivalents.

Checks: `scale.maxMagnitude > 0`; unit declared; unique vector IDs; `"add"` has at least two vectors; non-zero magnitudes within scale (and resultant within scale for `"add"`); `predict` matches computed target.

```json
{
  "id": "sample-vec-add",
  "kind": "interactive",
  "widget": "vector-board",
  "caption": "Drag either force arrow tip-to-tail to see how the resultant updates.",
  "settings": {
    "title": "Tip-to-tail force addition",
    "task": "add",
    "scale": { "maxMagnitude": 10, "unit": "N", "tickStep": 2 },
    "vectors": [
      { "id": "f1", "label": "F₁", "colorRole": "coral", "x": 6, "y": 0 },
      { "id": "f2", "label": "F₂", "colorRole": "cyan", "x": 0, "y": 8 }
    ],
    "predictTarget": "resultant-magnitude"
  }
}
```

### 4. `step-through-figure`

Ordered stages referencing figure records (`FigureRef`: `{ id, revision }`) with explanations, Back/Next buttons, numbered stage pills, keyboard navigation (`ArrowLeft`/`ArrowRight`/`Home`/`End`), and a full ordered table of stages. Accepts a `renderFigure` prop so stored SVGs can be plugged in later without changing the widget.

Checks: at least 2 stages; unique optional stage IDs; warns on duplicate figure refs; `predict` matches stage count.

```json
{
  "id": "sample-step-freefall",
  "kind": "interactive",
  "widget": "step-through-figure",
  "caption": "Step through the apparatus setup, release, and graph analysis.",
  "settings": {
    "title": "Measuring free fall",
    "stages": [
      {
        "id": "setup",
        "title": "Set up the electromagnet and trapdoor",
        "figure": { "id": "free-fall-setup", "revision": 1 },
        "explanation": "Hold a steel ball beneath the electromagnet and place the light gate a measured distance s below it."
      },
      {
        "id": "drop",
        "title": "Release the ball and start the timer",
        "figure": { "id": "free-fall-drop", "revision": 1 },
        "explanation": "Cutting the current releases the ball from rest and starts the timer simultaneously."
      }
    ]
  }
}
```

## What is left

- **Browser verification:** Done by the [exit check](physics-interactive-notes-exit-check.md) at 1440px and 390px. The site has no dark mode, so dark was only tried by forcing the class on the widget gallery.
- **Stored SVG integration:** `StepThroughFigure` currently renders a labelled placeholder box showing the figure ID and revision. Once the figures track merges its SVG loader, pass `renderFigure` from `interactive/View.tsx` and the staff gallery.
- **Replacing `MotionGraphExplorer`:** The live 2.1 `motion-graph` block is intentionally untouched. Migrating it onto `graph-explorer` waits for visual/browser sign-off and interactive draggable endpoints if desired.
- **Staff gallery tab:** `/admin/courses/physics-9702/widgets` is linked directly by URL so we did not collide with the topics track editing `Frame.tsx`.
- **Richer block editor:** `interactive/Form.tsx` validates JSON settings and displays live findings; structured per-widget form inputs can be added later if authors need them.
- **Warnings in `checkSection`:** `defineBlock`'s `Checks` helper exposes `problem`, not `warning`, so widget warnings are shown in `Form.tsx` and returned by `widgets[kind].check(...)` (for MCP dry runs), while `checkSection` surfaces all problems.

## Adding a fifth widget

1. Add the new literal key to `widgetKind` in `apps/website/src/lib/course/lessons/blocks/interactive/index.ts`.
2. Create `apps/website/src/lib/course/lessons/blocks/interactive/<name>.ts` with a strict Zod settings schema, pure maths helpers (using `lib/course/calc`), prediction calculation, `check`, and `textEquivalent`.
3. Register its schema in `widgetSettings`, its entry in `widgets`, its branch in `interactiveBlockSchema`, `checkInteractiveBlock`, `interactiveTextEquivalent`, `blankInteractiveSettings`, `WIDGET_LABELS`, and `samples.ts` (2–3 verified samples).
4. Create `apps/website/src/components/course/widgets/<Name>.tsx` reusing `WidgetShell`, `WidgetControl`, `WidgetPredictGate`, `WidgetValuesTable`, and `ROLE_STYLE`, and add it to `widgetRenderers` in `components/course/widgets/renderers.tsx`.
5. Add unit tests for schema/checks/maths and SSR component tests, then verify `samples.ts` passes with zero problems.
