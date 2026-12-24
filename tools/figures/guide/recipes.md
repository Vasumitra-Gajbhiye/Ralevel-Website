# Recipes

Find your figure, copy the example, keep its layout. `new <id> --use … --like <example>` does the copying.

| You need to show | Recipe | Desk ink example | Two-ink plate example |
| --- | --- | --- | --- |
| How one quantity changes with another, and the area means something | graph with areas | `area-under-graph` | `q-velocity-time-graph`, `q-normal-curve` |
| A graph with lengths or gradients marked on it | graph with measurements | `wave-measurements`, `energy-profile`, `tangent-gradient` | `q-stationary-wave` |
| Two or three graphs that share an axis | linked graphs | `three-graphs` | |
| Amounts for separate groups, or peaks | bars | | `q-osmosis-bars`, `q-mass-spectrum` |
| Supply, demand and the like | economics diagram | `demand-shift` | `q-tax-areas` |
| Something moving, with arrows | motion with vectors | `projectile` | `q-projectile-cliff` |
| Forces on one object | free-body diagram | `forces-on-a-slope` | `q-beam-moments` |
| A circuit | circuit | `potential-divider` | `q-internal-resistance` |
| A logic circuit | logic circuit | | `q-logic-circuit` |
| Apparatus set up for an experiment | practical set-up | `titration`, `free-fall-timer` | `q-trolley-light-gates`, `q-gas-collection`, `q-double-slit` |
| Reading an instrument or a scale bar | read the scale | | `q-burette-reading`, `q-magnification` |
| The parts of something | labelled structure | `plant-cell`, `cell-membrane` | `q-cell-parts` |
| A molecule | molecule | | `q-displayed-formula` |
| Electron pairs moving | reaction mechanism | `nucleophilic-substitution` | |
| Stages, one after another | steps in order | `mitosis`, `enzyme-action`, `binary-search` | |
| Stages that come round again | cycle | `fetch-execute-cycle` | |
| Things that branch | tree | | `q-binary-tree` |
| Lengths and angles | geometry | | `q-sector-area` |
| A common error | right and slip | `right-and-slip` | |
| Two ideas that get mixed up | two ideas side by side | `displacement` | `q-walk-there-and-back` |
| Four pictures to choose from | multiple-choice pictures | | `q-graph-options` |
| A card's front and back | flashcard front and back | `card-area-front`, `card-area-back`, `card-sensor` | |
| The top of a topic page | topic cover | `cover-equations-of-motion`, `cover-chemical-bonding` | `question-cover-motion` |
| What our arrows and icons mean | key | `arrows-and-icons` | |

If the example you want is in the other style, copy it anyway: the parts have the same names in both. Then change the colours to your style's, swap `tag()` for `text()` or back, and set `focus` or `colours`.

## Notes on each recipe

**Any graph.** Everything goes through `plot()`: `const g = plot({ x: [0, 10], y: [0, 20], … })`, then `g.curve(fn)`, `g.line(data)`, `g.p(x, y)`. Type data values, never pixels. Order: shading, `g.frame`, guides, curves, dots, labels. Tick only the values the point needs. For a rough curve with no numbers, still write a function with the right shape: it must start, bend and level off where the real one does.

**Graph with areas.** `shade(g.area(fn, from, to))`. A second area gets `{ second: true }`. Labels inside go on a tag.

**Linked graphs.** Same left edge, same width, one set of time labels at the bottom, dashed guides running through all of them at each change.

**Motion with vectors.** One number sets the scale: `const u = 128`, and each part is `u * cos`, `u * sin`. Close the parts with guides from the same corner points. Earlier and later positions are `ball(x, y, r, c, { ghost: true })` at equal times.

**Free-body diagram.** One object. Only the forces that act **on** it. Each arrow starts where the force acts. Arrow lengths follow the sizes: if the object is in equilibrium they must cancel, so work them out.

**Circuit.** `wire()` the whole loop as one closed rectangle first, then drop each `comp()` on the wire; it hides the wire behind itself. Put `joint()` where three wires meet. An ammeter sits in the loop; a voltmeter is on its own wire across its component. Check the cell: the long line is positive, and conventional current leaves from it.

**Practical set-up.** Draw the bench first. Everything stands on it, hangs from something or is held by a clamp. Liquids level, tubes ending inside what they lead to, no gas escaping from an open end. Name each thing once.

**Labelled structure.** The drawing at the left, names in one column at the right, in top-to-bottom order.

**Read the scale.** Work out positions from the value: `const y = (v) => top + (v - 23) * unitsPerCm`. Put a comment in the file with the reading. Enlarge only the part being read.

**Molecule and mechanism.** Atoms at worked-out points, bonds between them. Carbon has 4 bonds, nitrogen 3, oxygen 2, hydrogen 1, unless there is a charge. A curly arrow starts **at** a lone pair or the middle of a bond and ends at an atom or a bond.

**Steps in order.** Equal cells, left to right or top to bottom, `link()` between them. The same object keeps the same colour in each cell. Three to five steps; more needs two figures.

**Cycle.** Steps on a circle, clockwise, starting at the top.

**Economics.** Supply and demand as functions, and their crossing worked out with algebra at the top of the file. Shift a curve by adding to its function. Price up the side, quantity along the bottom.

**Right and slip.** Same scene twice, one difference. `verdict()` and the word `right` or `slip` under each. The point says why.

**Geometry.** Draw angles and ratios true unless you write `not to scale`. Convert radians to degrees in the file.
