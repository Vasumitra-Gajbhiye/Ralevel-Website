# Figures as data (Phase 3)

This records what Phase 3 built for [Interactive notes at scale](physics-interactive-notes.md), the part vocabulary and what is left. Function signatures are in the [contracts](physics-interactive-notes-contracts.md#figures).

## What was done

- **Kit adapter** (`lib/course/figures/draw.ts`, `tools/figures/data.mjs`): a JSON `FigureSource` is validated, mapped onto the kit's own functions, checked by the kit's checker and returned as SVG with findings. Nothing sent in is run as code and no SVG is accepted. `use` picks the style: `notes` is Desk ink, `question` is Two-ink plate.
- **Second safety pass** (`figures/sanitize.ts`): every SVG is parsed and written out again from an allow-list of elements and attributes, both after drawing and when read from storage.
- **Records** (`figures/index.ts`): `saveFigure` writes a draft figure item through the course store. A writer's draft is sent for review from the figure's staff page (`submit_figure`). A reviewer approves it there.
- **Showing figures**: a `figure` block (and the quick revision figure) takes an old `FigureId` or `{ id, revision }`. Questions and choices show their optional `picture` in practice, lesson checks, the mistake notebook and staff preview. The step-through figure widget draws its stages from stored records in lessons. Students get only approved, unhidden revisions, with the figure's description as the accessible name.
- **Checks**: a section or question is stopped if a figure it names (including a step-through stage) is missing, hidden or made for the other use, and cannot be published until that figure is approved. The kit stops a question figure whose labels, title or description show anything in its `answer` list.
- **Seeds**: the seven 2.1 figures are redrawn in Desk ink (`figures/kinematics.ts`) as figure records waiting for review. The live 2.1 lesson still uses the old components.

## Part vocabulary

`parts` is a list of 1 to 64 objects, drawn back to front on a 640 wide canvas (`height` 200 to 660, default 400). The schema is `figures/parts.ts`; unknown parts and unknown fields are rejected. The examples below are also in [parts.json](physics-interactive-notes-figures/parts.json), and a test draws each one.

| Part | Example |
| --- | --- |
| `plot` | `{"part": "plot", "at": [82, 65, 480, 264], "x": [0, 10], "y": [0, 10], "xName": "time", "yName": "activity", "xTicks": [0, 5, 10], "grid": [1, 1], "lines": [], "curves": [{"name": "decay", "tangent": {"x": 3, "reach": 1}}]}` |
| `line` | `{"part": "line", "points": [[30, 30], [610, 370]]}` |
| `curve` | `{"part": "curve", "points": [[30, 30], [300, 60], [610, 370]]}` |
| `stroke` | `{"part": "stroke", "points": [[30, 30], [610, 370]], "dash": true}` |
| `shape` | `{"part": "shape", "points": [[100, 200], [300, 200], [300, 100]]}` |
| `blob` | `{"part": "blob", "points": [[200, 200], [300, 130], [400, 200], [300, 270]]}` |
| `disc` | `{"part": "disc", "centre": [320, 190], "radius": 20}` |
| `ball` | `{"part": "ball", "centre": [320, 190], "radius": 20, "ghost": true}` |
| `block` | `{"part": "block", "at": [160, 90], "width": 180, "height": 100}` |
| `rod` | `{"part": "rod", "at": [200, 60], "width": 24, "height": 220}` |
| `guide` | `{"part": "guide", "from": [70, 100], "to": [510, 100]}` |
| `link` | `{"part": "link", "from": [70, 100], "to": [510, 100]}` |
| `ray` | `{"part": "ray", "from": [70, 100], "to": [510, 150]}` |
| `arrow` | `{"part": "arrow", "from": [80, 150], "to": [500, 150], "quantity": "force", "label": "*F*"}` |
| `dim` | `{"part": "dim", "from": [40, 100], "to": [40, 300], "label": "*h*"}` |
| `angle` | `{"part": "angle", "at": [220, 220], "from": 0, "to": 40, "label": "*\u03b8*"}` |
| `text` | `{"part": "text", "at": [70, 80], "label": "speed"}` |
| `tag` | `{"part": "tag", "at": [210, 80], "label": "velocity", "quantity": "velocity"}` |
| `name` | `{"part": "name", "at": [430, 120], "label": "sphere", "to": [220, 240]}` |
| `wire` | `{"part": "wire", "points": [[60, 60], [550, 60], [550, 340], [60, 340], [60, 60]]}` |
| `joint` | `{"part": "joint", "at": [220, 60]}` |
| `comp` | `{"part": "comp", "at": [240, 60], "kind": "cell", "flip": true}` |
| `crate` | `{"part": "crate", "at": [320, 300], "width": 110, "height": 80}` |
| `ground` | `{"part": "ground", "x": [0, 640], "y": 340, "to": 400}` |
| `hangingFrom` | `{"part": "hangingFrom", "x": [140, 500], "y": 60}` |
| `wall` | `{"part": "wall", "x": 120, "y": [80, 360], "side": -1}` |
| `trolley` | `{"part": "trolley", "at": [280, 340]}` |
| `slope` | `{"part": "slope", "at": [90, 330], "length": 450, "degrees": 25, "crateAt": 190}` |
| `spring` | `{"part": "spring", "from": [220, 100], "to": [220, 230]}` |
| `mass` | `{"part": "mass", "at": [220, 230]}` |
| `pulley` | `{"part": "pulley", "at": [220, 110], "radius": 24}` |
| `ring` | `{"part": "ring", "at": [350, 150], "radius": 28}` |
| `ruler` | `{"part": "ruler", "at": [40, 240], "width": 540, "from": 0, "to": 10, "every": 1, "number": 2}` |
| `lightGate` | `{"part": "lightGate", "at": [220, 300]}` |
| `stand` | `{"part": "stand", "at": [120, 350], "top": 45, "arm": [280, 90]}` |
| `meterBox` | `{"part": "meterBox", "at": [410, 340], "reading": "*t* / s", "width": 160, "height": 100}` |
| `beaker` | `{"part": "beaker", "at": [300, 340], "level": 0.4}` |
| `testTube` | `{"part": "testTube", "at": [300, 100]}` |
| `conical` | `{"part": "conical", "at": [300, 320]}` |
| `cylinder` | `{"part": "cylinder", "at": [300, 320]}` |
| `thermometer` | `{"part": "thermometer", "at": [320, 80], "height": 210, "level": 0.4}` |
| `burette` | `{"part": "burette", "at": [300, 40], "height": 180, "fillTo": 90}` |
| `gasSyringe` | `{"part": "gasSyringe", "at": [230, 100], "out": 0.4}` |
| `bung` | `{"part": "bung", "at": [230, 160]}` |
| `tube` | `{"part": "tube", "points": [[200, 150], [210, 90], [400, 90]]}` |
| `tripod` | `{"part": "tripod", "at": [300, 310]}` |
| `bunsen` | `{"part": "bunsen", "at": [280, 300]}` |
| `flame` | `{"part": "flame", "at": [280, 200]}` |
| `heat` | `{"part": "heat", "at": [280, 260]}` |

- `comp` kinds: `cell`, `battery`, `resistor`, `variable`, `thermistor`, `ldr`, `lamp`, `ammeter`, `voltmeter`, `motor`, `switch`, `closed`, `capacitor`, `diode`, `led`, `supply`.
- `plot` curve names: `enzymeTemperature`, `enzymePh`, `saturation`, `limitingFactor`, `oxygen`, `population`, `actionPotential`, `decay`, `charging`, `growth`, `inverse`, `inverseSquare`, `lamp`, `diode`, `resonance`, `damped`, `boltzmann`, `titration`, `averageCost`, `averageVariableCost`, `marginalCost`. A plot takes named curves and point lists, never a formula.

## Before and after

| Figure | Before | After |
| --- | --- | --- |
| `journey` | ![before](physics-interactive-notes-figures/journey-before.png) | ![after](physics-interactive-notes-figures/journey-after.png) |
| `three-graphs` | ![before](physics-interactive-notes-figures/three-graphs-before.png) | ![after](physics-interactive-notes-figures/three-graphs-after.png) |
| `secant-tangent` | ![before](physics-interactive-notes-figures/secant-tangent-before.png) | ![after](physics-interactive-notes-figures/secant-tangent-after.png) |
| `free-fall-apparatus` | ![before](physics-interactive-notes-figures/free-fall-apparatus-before.png) | ![after](physics-interactive-notes-figures/free-fall-apparatus-after.png) |
| `projectile` | ![before](physics-interactive-notes-figures/projectile-before.png) | ![after](physics-interactive-notes-figures/projectile-after.png) |
| `area-split` | ![before](physics-interactive-notes-figures/area-split-before.png) | ![after](physics-interactive-notes-figures/area-split-after.png) |
| `launch` | ![before](physics-interactive-notes-figures/launch-before.png) | ![after](physics-interactive-notes-figures/launch-after.png) |

## What is left

- A person needs to review and approve the seven redraws, then switch the 2.1 lesson's figure blocks to the records.
- **Not tested**: no production build, Docker build, browser check or database test was run. `Dockerfile.website` copies `tools/figures` into the image, and `next.config.mjs` keeps `@ralevel/figures` external and includes the glyph files. A Node file trace of `tools/figures/data.mjs` finds every kit file and both glyph sets, but how Next bundles the workspace package in the standalone output still needs a build. Check this before deploying: course pages load the kit when they load the seeds, so a missing file would break them, not only the figures.
- The answer check uses the figure's own `answer` list. It is not compared with the question that shows the figure, so a reviewer must still look.
- There is no staff editor for a figure's JSON. Drawing comes from `saveFigure`, which the Notes MCP track will call.
- The picture fields in the staff editors take a figure ID and version by hand.
- The widget gallery keeps the placeholder for step-through stages, because its sample figures don't exist.
- The flashcard agent's drawing rules have not been changed (optional in the plan).
