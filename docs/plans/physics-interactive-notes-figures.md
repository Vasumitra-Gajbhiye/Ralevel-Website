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

`parts` is a list of 1 to 64 objects, drawn back to front on a canvas 640 units wide. The kit accepts heights of 260–660 for notes and 200–660 for questions. The default is 400. Across the drawing, allow up to 128 ruler and axis marks and 4,096 points in point lists, graph lines, areas, guides, dots and curves. Each named curve uses 241 points. These limits keep the checker from comparing thousands of labels against one another.

The schema in `figures/parts.ts` rejects unknown parts and fields. The examples below are also in [parts.json](physics-interactive-notes-figures/parts.json), and a test draws each one. Arrow quantities are `displacement`, `velocity`, `acceleration`, `force`, `current`, `flow`, `field`, `change` and `plain`.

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

The left column of pictures comes from the old React components rendered to static markup and rasterised with Sharp. The type may differ slightly from a browser's fonts. The right column comes from the kit. Both use the original lesson's physics.

| Figure | Before | After |
| --- | --- | --- |
| `journey` | ![before](physics-interactive-notes-figures/journey-before.png) | ![after](physics-interactive-notes-figures/journey-after.png) |
| `three-graphs` | ![before](physics-interactive-notes-figures/three-graphs-before.png) | ![after](physics-interactive-notes-figures/three-graphs-after.png) |
| `secant-tangent` | ![before](physics-interactive-notes-figures/secant-tangent-before.png) | ![after](physics-interactive-notes-figures/secant-tangent-after.png) |
| `free-fall-apparatus` | ![before](physics-interactive-notes-figures/free-fall-apparatus-before.png) | ![after](physics-interactive-notes-figures/free-fall-apparatus-after.png) |
| `projectile` | ![before](physics-interactive-notes-figures/projectile-before.png) | ![after](physics-interactive-notes-figures/projectile-after.png) |
| `area-split` | ![before](physics-interactive-notes-figures/area-split-before.png) | ![after](physics-interactive-notes-figures/area-split-after.png) |
| `launch` | ![before](physics-interactive-notes-figures/launch-before.png) | ![after](physics-interactive-notes-figures/launch-after.png) |

## Review of the seven proofs

I checked each [kit proof](../../tools/figures/README.md) at full size, at phone size and in grey. The first sentence in each middle cell is the point I could see with the caption covered. The last column gives a suggested caption for the owner. The figures are all notes, so the question about revealing a practice answer does not apply.

| Figure | What I saw and checked against the description | Suggested caption |
| --- | --- | --- |
| Journey | The two legs together are longer than the displacement. The arrows above the ruler go from 0 to 12 m and back to 8 m. The arrow below it ends at the same 8 m mark. The original 12 m and 4 m give 16 m by addition and 8 m by subtraction. The separate rows keep both directions clear in grey. | Add both lengths for distance. For displacement, draw one arrow from the start to the finish. |
| Three graphs | Each change of slope lines up with a change on the graph below. The guides at 2 s and 4 s divide the original six seconds into equal intervals. Acceleration of 2, 0 and −2 m s⁻² gives a peak speed of 4 m s⁻¹. Areas of 4, 8 and 4 m give displacements of 4, 12 and 16 m at successive boundaries. The short axis label *a* fits on a phone. The separate axes and shading work in grey. | Read down the guides to see how velocity and acceleration change together. The area under the velocity graph gives the displacement. |
| Secant and tangent | The dashed line joins two points and the solid line touches the curve at the marked instant. For the lesson's *s* = *t*²/2, the secant rises 8 m in 4 s. The tangent at 3 s touches at 4.5 m and has gradient 3 m s⁻¹. The two pointers now end on distinct lines, clear even in grey. | The secant gives the average velocity of 2 m s⁻¹. At 3 s the tangent gives the instantaneous velocity of 3 m s⁻¹. |
| Free fall | The height runs from the underside of the ball to the top of the trapdoor. The wire from the magnet reaches the timer above and the wire from the trapdoor reaches it below. The wires clear the labels. The dashed fall line and downward *g* arrow remain distinct. The timer shows the quantity and unit without inventing a reading. | Measure the distance the bottom of the ball falls. Time it from release until the ball hits the trapdoor. |
| Projectile | Equal horizontal steps accompany progressively larger drops. The original model uses a 5 m fall, 4 m s⁻¹ across and *g* = 10 m s⁻². Five positions a quarter of a second apart cover one second. Halfway through, the horizontal and downward arrows have lengths in the ratio 4 to 5. Their labels sit beside the two arrows, separate from the dashed steps. | In equal times the ball travels equal distances across, but falls further each time. |
| Area split | The rising velocity line encloses a rectangle and a triangle. The dashed boundary at *u* separates them in grey. The pointer identifies the gradient and the dimension marks the rise *at*. The area labels fit inside their regions. The axes are symbolic. | The rectangle gives *ut*. The triangle adds half the base *t* times the height *at*, giving a total displacement of *ut* + ½*at*². |
| Launch | Only the horizontal velocity remains at the top. Both horizontal arrows have the same length and label. Their lengths and the vertical component come from one velocity scale at the original sketch's 40° angle, shown symbolically as θ. The dashed trajectory ends at launch height. The range lies below the ground line, clear of the component labels. | The vertical component falls to zero at the top. The horizontal component stays at *u* cos θ throughout the flight. |

The descriptions match the objects, measurements and directions in these proofs. The labels remain readable at phone size. The three graphs are the densest drawing, so they share one time axis. The outlined lettering, guide lines, pointers and arrows match the Desk ink examples. The apparatus uses a rod and winding lines for the electromagnet and a hinged block for the trapdoor. Neither needs a new kit part.

## What is left

- A person needs to review and approve the seven redraws, then switch the 2.1 lesson's figure blocks to the records.
- **Checked by the exit check** ([report](physics-interactive-notes-exit-check.md)): the production build first failed, because the kit read its glyphs with `new URL`. They are now imported, so they are bundled into the server chunks. Next bundles `@ralevel/figures` even though `next.config.mjs` lists it as external, so the glyph tracing entry and the runner-stage copy of `tools/figures` in `Dockerfile.website` are probably no longer needed (not tried; both are left in place). The Docker image itself has not been built.
- Check for clues in the geometry, paraphrases and alternative units by eye. The kit checks the brief's `answer` list when drawing. A question also checks its prompt picture against the correct choice text or numerical answer, including the displayed rounding. This is a literal text check. A choice picture can itself show the right option.
- There is no staff editor for a figure's JSON. The Notes MCP calls `drawFigure` and `saveFigure`.
- The picture fields in the staff editors take a figure ID and version by hand.
- The widget gallery keeps the placeholder for step-through stages, because its sample figures don't exist.
- The flashcard agent's drawing rules have not been changed (optional in the plan).
