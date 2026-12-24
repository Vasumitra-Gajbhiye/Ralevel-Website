# Parts

Everything `draw` can use. Take what you need: `draw: ({ plot, arrow, name }) => [ … ]`. See them drawn in `pictures/parts-desk-*.png` and `pictures/parts-plate-*.png`.

- Points are `[x, y]`. x grows to the right, **y grows downwards**. The canvas is 640 wide.
- `c` is a colour name from your style's page. `"none"` means no fill. Leave `c` out and an object takes its ordinary colour.
- `o` is options in braces. Lines and shapes all take `c` (line colour) and `w` (width) there. Leave `w` alone unless this page gives a number.
- Arrays can hold arrays: `[1, 2, 3].map((i) => ball(i * 40, 90))` is fine.
- `W` and `H` are the canvas size.

## Words

| Call | Does |
| --- | --- |
| `text(x, y, s, o)` | Words from (x, y), the left end of the first line's baseline. `at: "middle"` or `"end"`, `bold`, `size`, `c` |
| `tag(cx, cy, s, o)` | A label centred on a point. `c` is the tape's colour, `size`. On Two-ink plate there is no tape: it is plain words on a small white patch |
| `name(cx, cy, s, to, o)` | A label centred on (cx, cy) with a pointer to the point `to`. `from: "left" \| "right" \| "top" \| "bottom"` sets the side the pointer leaves, `curl` its bend (0 is straight), `dot: false` leaves out the end dot. For one name on several things, `to` can be a list of points |
| `dim(a, b, s, o)` | A length between two points, label on the line. `c`. `side: 1` moves the label off it, to the right as you go from a to b, and `-1` to the left. So for a left-to-right length, 1 is below. Leave `s` as `""` for no label |
| `angle(p, from, to, s, o)` | An angle at p in degrees, 0 is right and 90 is up. A right angle draws a square. The label finds its own place in the gap; `away` pushes it out, `put: [x, y]` places it, `r` sets the radius |
| `measure(s, { size, bold })` | `{ w, h }` of some words, to plan room for them |

In any string: `*v*` is an italic symbol, `^2` or `^{2−}` is raised, `_1` or `_{max}` is lowered, `\n` starts a new line. So `"*E*_a"`, `"m s^−2"`, `"SO_4^{2−}"`. Greek letters and − × ÷ ± ≤ ≥ ≈ ° √ → ⇌ ∝ ∞ are there. LaTeX isn't.

## Arrows

`arrow(a, b, quantity, o)` where quantity is `displacement`, `velocity`, `acceleration`, `force`, `current`, `flow`, `field`, `change` or `plain`.

| Quantity | Desk ink | Head |
| --- | --- | --- |
| `displacement` | indigo | one head, a dot at the start |
| `velocity`, `current`, `flow` | cyan | one head |
| `acceleration` | coral | two heads |
| `force`, `change` | coral | one head |
| `field` | indigo | one head |
| `plain` | ink | one head |

On Two-ink plate the heads are the same and every arrow is black, except the one with `focus: true`.

- `label`, with `at: "tip"` (default), `"mid"` or `"tail"`. For `"mid"`, `side: 1` is to the right of the arrow's direction and `-1` to the left. `away: 6` pushes it out.
- `weight: "part"` is thinner, for components and second arrows.
- `focus: true` makes it cyan on Two-ink plate.
- `ink: "ink"` when the label's own colour is too weak on its background.

`ray(a, b, { weight, focus, head })` is a ray of light: a straight line with the arrowhead just past its middle.

`link(a, b, { mid })` is a plain connector between steps, bent through `mid`.

## Lines and shapes

| Call | Does |
| --- | --- |
| `line(pts, o)` | Straight pieces through the points. `c`, `w`, `dash: true` |
| `curve(pts, o)` | A smooth line through a few points |
| `stroke(pts, o)` | A line exactly through many worked-out points |
| `guide(a, b)` | A dashed construction line |
| `shape(pts, c, o)` | A cornered shape with an outline. `flush: true` keeps the colour inside the outline |
| `blob(pts, c, o)` | The same with a curved outline |
| `disc(x, y, r, c, o)` | A circle. `bare: true` for no outline |
| `ring(x, y, r)` | A circle that says "look here": coral on Desk ink, cyan on Two-ink plate |
| `fill(pts, c)` | Colour with no outline |
| `shade(pts, { second })` | An area that means something. It covers what is behind it, so draw outlines after it |
| `hatch(pts, o)` | Ruled lines inside a shape. `gap`, `angle`, `c` |
| `dots(pts, o)` | Printed dots inside a shape. `size`, `gap`, `c` |
| `ground(x0, x1, y, { to })` | The surface things stand on. On Desk ink `to` colours down to that y |
| `rod(x, y, w, h, c)` `block(x, y, w, h, c)` `ball(x, y, r, c, { ghost })` | Solid things from their top left; a ball from its centre |

Point lists: `box(x, y, w, h)`, `roundBox(x, y, w, h, r)`, `oval(cx, cy, rx, ry, from, to)` (degrees clockwise from the right), `smooth(pts)`, `bend(a, via, b)`, `sample(fn, x0, x1)`.

Moving things: `polar(p, r, deg)` (0 right, 90 up), `lerp(a, b, t)`, `shift(pts, dx, dy)`, `spin(pts, deg, cx, cy)`; and for finished parts `move(dx, dy, …)`, `turn(deg, [cx, cy], …)`, `fade(0.4, …)`, `clip(pts, …)`.

Worked-out motion: `flight(x0, y0, range, deg)` gives `.path`, `.at(0 to 1)`, `.ux`, `.uy`. `incline(x0, y0, length, deg)` gives `.at(along, up)`, `.outline`, `.u` (up the slope), `.n` (away from it).

## Graphs

```js
const g = plot({
  x: [0, 6], y: [0, 14],            // smallest and largest value on each axis
  at: [92, 58, 480, 280],           // left, top, width, height in canvas units
  xName: "time / s", yName: "velocity / m s^−1",
  xTicks: [0, 2, 4, 6], yTicks: [[12, "*v*"]],   // a value, or [value, "label"]
  grid: [1, 2],                     // squares every 1 and every 2; leave out for none
  crossAt: 0,                       // where the x axis crosses, if not at the bottom
});
```

`g.frame` draws the axes. Then: `g.curve(fn, { from, to, c })`, `g.line(data)`, `g.area(fnOrData, from, to)` (points for `shade`), `g.dot(x, y)`, `g.cross(x, y)`, `g.drop(x, y, "xy")` (guides to the axes), `g.tangent(fn, x, reach)`, `g.bar(x0, x1, c, height)` (`c` can be `"shade"`), `g.note(x, y, s, { dx, dy })`. `g.p(x, y)`, `g.X(x)` and `g.Y(y)` turn values into canvas points. `g.bottom` is the axis line.

A curve can change colour part-way: draw it twice, with `to` and `from` at the join.

### Ready-made shapes

`curves` has the graphs that every course sketches, with their true shapes. Use them as `g.curve(curves.decay)`. They fit `x: [0, 10], y: [0, 10]` unless the table says otherwise. See them in `pictures/parts-desk-5.png`.

| Call | What it is | Also gives |
| --- | --- | --- |
| `curves.enzymeTemperature` | Rate against temperature: steeper and steeper, a peak, then a steep fall | `.top` |
| `curves.enzymePh` | Rate against pH: a bell | `.top` |
| `curves.saturation` | Rate against substrate concentration, bending towards a limit | `.limit`, `.half` |
| `curves.limitingFactor` | Photosynthesis against light: a straight rise, then level | `.limit` |
| `curves.oxygen(p50)` | Haemoglobin. x 0 to 14 kPa, y 0 to 100 %. 3.5 is normal, 5 is with more carbon dioxide | |
| `curves.population` | S-shaped growth to a limit | `.limit` |
| `curves.actionPotential` | x 0 to 5 ms, y −90 to 50 mV | |
| `curves.decay` | Radioactive decay, a capacitor discharging, light through an absorber | `.half` |
| `curves.charging` | A capacitor charging, speed reaching terminal velocity | `.limit` |
| `curves.growth` | Growth with no limit | |
| `curves.inverse`, `curves.inverseSquare` | Pressure and volume; field or intensity against distance | |
| `curves.lamp`, `curves.diode` | Current against p.d. x and y from −10 to 10 | |
| `curves.resonance(damping)`, `curves.damped` | Amplitude against driving frequency (natural frequency at 5; 0.18 light, 0.6 heavy); displacement against time | |
| `curves.boltzmann(kT)` | Molecules against energy: 2.2 cooler, 3 hotter, equal areas | |
| `curves.titration({ acid, alkali })` | True pH. x 0 to 50 cm³, y 0 to 14. `"strong"` or `"weak"`; the end point is at 25 cm³ | |
| `curves.averageCost`, `.averageVariableCost`, `.marginalCost` | Marginal cost cuts both at their lowest points | `.lowest` on the averages |

Leave room: names need about 45 units above `top`, and 40 below the axis (62 with ticks).

## Circuits

`wire(pts)`, `joint(x, y)`, and `comp(kind, x, y, o)` centred on the wire. Kinds: `cell` `battery` `resistor` `variable` `thermistor` `ldr` `lamp` `ammeter` `voltmeter` `motor` `switch` `closed` `capacitor` `diode` `led` `supply` (two open terminals, + on the left).

`dir: "v"` for an upright wire. `label` with `side: "above" | "below" | "left" | "right"`. `away` pushes the label out, `ink` colours it, and `c` fills a lamp or a meter. To mark one on Two-ink plate, put `ring(x, y, 21)` on it. `flip: true` turns it round. A cell's long, positive line is at the left, or at the bottom with `dir: "v"`; `flip` swaps it.

## Objects

Standing things take `(x, base)`: their middle, and the y they stand on.

| Mechanics | Bench |
| --- | --- |
| `crate(x, base, w, h)` | `beaker(x, base, { w, h, level, c })` |
| `slope(s)`, `crateOn(s, along)` with `s = incline(…)` | `conical(x, base, { w, h, level, c })` |
| `trolley(x, base, w)` | `testTube(x, top, { w, h, level, c })` |
| `spring(a, b, { coils, r })` | `cylinder(x, base, { h, level })` measuring cylinder |
| `mass(x, top, { w, h })` hanging | `burette(x, top, h, { fillTo })` |
| `hangingFrom(x0, x1, y)` a ceiling, `wall(x, y0, y1, { side })` a wall | `stand(x, base, top, armY, armX)` clamp stand |
| `pulley(x, y, r)` | `bunsen(x, base)`, `tripod(x, base)`, `heat(x, y)`, `flame(x, base)` |
| `lightGate(x, base)` | `thermometer(x, top, h, level)` |
| `meterBox(x, base, reading, { w, h })` timer, balance, meter | `gasSyringe(x, y, { w, out })`, `bung(x, y, w)`, `tube(pts)` |
| `ruler(x, y, w, { from, to, every, number })` gives `.body` and `.px(value)` | `pencil(x, y, length, deg)`, `pencilPot(x, base)`, `book(x, base, w, h)` |

| Biology | Chemistry |
| --- | --- |
| `nucleus(x, y, r)` | `atom(x, y, "CH_3", { on, size })` symbol; `on` is the colour behind it |
| `chloroplast(x, y, deg, scale)` | `bond(a, b, { order, gap })` between two atoms' centres |
| `mitochondrion(x, y, deg, scale)` | `curly(from, via, to)` an electron pair moving |
| `phospholipid(x, y, dir)` | `lonePair(x, y, deg)` |
| `bilayer(x0, x1, y, { gaps })` | `electron(x, y, "dot" \| "cross", { r, c })` |

| Steps and logic | Signs |
| --- | --- |
| `card(cx, cy, w, h, s, { c, bold, round })` a box of words; it tells you if they don't fit | `verdict(x, y, true)` tick or cross |
| `node(x, y, s, { r, c })` a circle of words | `icons.idea(x, y)`, `icons.worked`, `icons.tip`, `icons.slip` |
| `gate("AND", x, y)` gives `.body` and the pins `.a` `.b` `.in` `.out`. Wire the pins first, then add the body | |

Bare lists of points you can pass to any shape: `slope.outline`, `g.area(…)`, `flight(…).path`.
