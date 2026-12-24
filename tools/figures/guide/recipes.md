# Recipes

Find your figure, copy the example, keep its layout. `new <id> --use … --like <example>` does the copying.

| You need to show | Recipe | Desk ink example | Two-ink plate example |
| --- | --- | --- | --- |
| How one quantity changes with another, and the area means something | graph with areas | `area-under-graph` | `q-velocity-time-graph`, `q-braking-car`, `q-normal-curve` |
| A graph with lengths or gradients marked on it | graph with measurements | `wave-measurements`, `energy-profile`, `tangent-gradient` | `q-stationary-wave` |
| A graph with no numbers, where the shape is the point | sketch graph | `enzyme-temperature`, `action-potential`, `boltzmann-distribution`, `cost-curves` | `q-titration-curve` |
| Two or three graphs that share an axis | linked graphs | `three-graphs` | |
| Amounts for separate groups, or peaks | bars | | `q-osmosis-bars`, `q-mass-spectrum` |
| A histogram | graph with areas | | `q-journey-histogram` |
| Supply, demand and the like | economics diagram | `demand-shift`, `production-possibility-curve` | `q-tax-areas` |
| Something moving, with arrows | motion with vectors | `projectile` | `q-projectile-cliff` |
| Forces on one object | free-body diagram | `forces-on-a-slope` | `q-beam-moments`, `q-ladder-wall` |
| A circuit | circuit | `potential-divider` | `q-internal-resistance`, `q-thermistor-divider` |
| A logic circuit | logic circuit | | `q-logic-circuit` |
| Apparatus set up for an experiment | practical set-up | `titration`, `free-fall-timer` | `q-trolley-light-gates`, `q-gas-collection`, `q-double-slit`, `q-copper-electrolysis` |
| Light meeting a surface, a lens or a mirror | ray diagram | `total-internal-reflection` | `q-refraction-glass-block` |
| Reading an instrument or a scale bar | read the scale | | `q-burette-reading`, `q-magnification` |
| The parts of something | labelled structure | `plant-cell`, `cell-membrane` | `q-cell-parts` |
| A molecule | molecule | `dot-and-cross-carbon-dioxide` | `q-displayed-formula` |
| Electron pairs moving | reaction mechanism | `nucleophilic-substitution` | |
| Stages, one after another | steps in order | `mitosis`, `enzyme-action`, `binary-search` | |
| Stages that come round again | cycle | `fetch-execute-cycle` | |
| Things that branch | tree | | `q-binary-tree` |
| Lengths and angles | geometry | | `q-sector-area` |
| A common error | right and slip | `right-and-slip` | |
| Two ideas that get mixed up | two ideas side by side | `displacement` | `q-walk-there-and-back` |
| Four pictures to choose from | multiple-choice pictures | | `q-graph-options` |
| A card's front and back | flashcard front and back | `card-area-front`, `card-area-back`, `card-synapse-front`, `card-synapse-back`, `card-gradient-st-front`, `card-gradient-st-back`, `card-sensor` | |
| The top of a topic page | topic cover | `cover-equations-of-motion`, `cover-chemical-bonding`, `cover-cell-structure` | `question-cover-motion` |
| What our arrows and icons mean | key | `arrows-and-icons` | |

If the example you want is in the other style, copy it anyway: the parts have the same names in both. Then change the colours to your style's, swap `tag()` for `text()` or back, and set `focus` or `colours`.

## Notes on each recipe

**Any graph.** Everything goes through `plot()`: `const g = plot({ x: [0, 10], y: [0, 20], … })`, then `g.curve(fn)`, `g.line(data)`, `g.p(x, y)`. Type data values, never pixels. Order: shading, `g.frame`, guides, curves, dots, labels. Tick only the values the point needs. A line takes the meaning colour of the quantity up its side: a displacement–time line is indigo, a velocity–time line is cyan.

**Sketch graph.** First look in `curves` ([parts.md](parts.md)): the common ones are there with their true shapes. If yours isn't, write down the rule it follows before you write the function: where it starts (at zero or not), which way it bends at each stage, whether it has a peak, whether it levels off, and what it does at the end. The most common slip is a curve that bends the wrong way. An enzyme's rate climbs more and more steeply before its peak; it isn't a dome. If you can't name the rule, ask.

**Graph with areas.** `shade(g.area(fn, from, to))`. A second area gets `{ second: true }`. Words inside an area go in `tag()`: a paper tag on Desk ink, plain words on a small white patch on Two-ink plate.

**Histogram.** The height is the frequency density, so write `frequency / width` in the code. Bars touch. `g.bar(10, 15, "shade", 6)` shades the one asked about. Tick the class edges and a few densities; the student works out the frequency.

**Linked graphs.** Same left edge, same width, one set of time labels at the bottom, dashed guides running through all of them at each change.

**Motion with vectors.** One number sets the scale: `const u = 128`, and each part is `u * cos`, `u * sin`. Close the parts with guides from the same corner points. Earlier and later positions are `ball(x, y, r, c, { ghost: true })` at equal times.

**Free-body diagram.** One object. Only the forces that act **on** it. Each arrow starts where the force acts. Arrow lengths follow the sizes: if the object is in equilibrium they must cancel, so work them out. **In a question,** draw the forces it gives and the one it asks for, and leave out any others: finding them is the student's job. Make those arrows the same length, so the unknown one can't be measured against the known one.

**Circuit.** `wire()` the whole loop as one closed rectangle first, then drop each `comp()` on the wire; it hides the wire behind itself. Put `joint()` where three wires meet. An ammeter sits in the loop; a voltmeter is on its own wire across its component. Check the cell: the long line is positive, and conventional current leaves from it.

**Ray diagram.** Draw the surface, then the normal as a `guide()` through the meeting point `P`. Place every ray with `polar(P, length, degrees)` and work the angle out from the law, so it is true on the page. `ray()` puts the arrowhead part of the way along and leaves `P` clear. Mark angles from the normal with `angle()`. A weaker ray is `{ weight: "part" }`.

**Practical set-up.** Draw the bench first. Everything stands on it, hangs from something or is held by a clamp. Liquids level, tubes ending inside what they lead to, no gas escaping from an open end. Name each thing once. For electrolysis, `comp("supply", …)` gives the two terminals; draw both electrodes alike, so the picture doesn't say which one changes.

**Labelled structure.** The drawing at the left, names in one column at the right, in top-to-bottom order.

**Read the scale.** Work out positions from the value: `const y = (v) => top + (v - 23) * unitsPerCm`. Put a comment in the file with the reading. Enlarge only the part being read.

**Molecule and mechanism.** Atoms at worked-out points, bonds between them. Carbon has 4 bonds, nitrogen 3, oxygen 2, hydrogen 1, unless there is a charge. A curly arrow starts **at** a lone pair or the middle of a bond and ends at an atom or a bond.

**Dot-and-cross.** One circle for each atom's outer shell, overlapping where electrons are shared. Dots belong to one element and crosses to the other. Then count: the electrons each atom brought, and the total round each atom. Use pointers with `dot: false`, because a dot here is an electron.

**Steps in order.** Equal cells, left to right or top to bottom, `link()` between them. The same object keeps the same colour in each cell. Three to five steps; more needs two figures.

**Cycle.** Steps on a circle, clockwise, starting at the top.

**Economics.** Supply and demand as functions, and their crossing worked out with algebra at the top of the file. Shift a curve by adding to its function. Price up the side, quantity along the bottom. To show a move along a curve, put guides from both points to both axes and `arrow(…, "change")` along each axis; an arrow on the curve itself is hard to see.

**Card front and back.** Draw the front, then make the back with `new <id> --like <front>`. Keep every object where it was. The answer goes where the `?` was; a long one may take two lines or move a little, but it must point to the same thing. The front's `answer` lists it, with any other wording a student might use.

**Right and slip.** Same scene twice, one difference. `verdict()` and the word `right` or `slip` under each. The point says why.

**Geometry.** Draw angles and ratios true unless you write `not to scale`. If you write it, mean it: make the drawing clearly different from the true shape, at least a fifth longer, shorter or wider somewhere, and keep the order right (the longer side still looks longer). An angle should be at least 8° out. In a ray diagram that asks for an angle, keep the bend in the true direction, as in `q-refraction-glass-block`. Convert radians to degrees in the file.
