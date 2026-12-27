// The picture index of every ready-made part, each with the call that draws it.
import { figure } from "./index.mjs";

// [heading, cells per row, cell height, [[call, draw(x, y, kit)], …]]: x, y is the middle of the cell.
const SECTIONS = [
  ["Arrows: the quantity picks the shape and colour", 4, 96, [...["displacement", "velocity", "acceleration", "force", "current", "flow", "field", "change", "plain"].map((q) => [`arrow(a, b, "${q}")`, (x, y, k) => k.arrow([x - 80, y], [x + 80, y], q)]), ["ray(a, b)", (x, y, k) => k.ray([x - 80, y], [x + 80, y])], ['ray(a, b, { weight: "part" })', (x, y, k) => k.ray([x - 80, y], [x + 80, y], { weight: "part" })]]],
  ["Words", 4, 104, [
    ["tag(x, y, s)", (x, y, k) => k.tag(x, y, "tag")], ["name(x, y, s, to)", (x, y, k) => k.disc(x + 88, y + 22, 12) + k.name(x - 40, y - 12, "name", [x + 80, y + 18])],
    ["dim(a, b, s)", (x, y, k) => k.dim([x - 90, y], [x + 90, y], "4 m")], ["angle(p, 0, 35, s)", (x, y, k) => k.line([[x + 60, y + 24], [x - 60, y + 24], [x + 40, y - 46]]) + k.angle([x - 60, y + 24], 0, 35, "*θ*")],
    ["text(x, y, s)", (x, y, k) => k.text(x, y + 8, "*v*^2 = *u*^2 + 2*as*", { at: "middle" })], ["guide(a, b)", (x, y, k) => k.guide([x - 80, y], [x + 80, y])], ["link(a, b)", (x, y, k) => k.link([x - 60, y], [x + 60, y])], ["verdict(x, y, true)", (x, y, k) => k.verdict(x - 30, y, true) + k.verdict(x + 30, y, false)],
  ]],
  ["Shapes and shading", 4, 118, [
    ["shape(box(…), c)", (x, y, k) => k.shape(k.box(x - 45, y - 30, 90, 60))], ["blob(roundBox(…), c)", (x, y, k) => k.blob(k.roundBox(x - 45, y - 30, 90, 60, 20))], ["block(x, y, w, h)", (x, y, k) => k.block(x - 45, y - 22, 80, 50)], ["rod(x, y, w, h)", (x, y, k) => k.rod(x - 60, y - 9, 120, 18)],
    ["ball(x, y, r)", (x, y, k) => k.ball(x - 26, y, 20, "metal", { ghost: true }) + k.ball(x + 30, y, 20)], ["ring(x, y, r)", (x, y, k) => k.disc(x, y, 18) + k.ring(x, y, 34)], ["shade(pts)", (x, y, k) => k.shade(k.box(x - 50, y - 32, 100, 64))], ["shade(pts, { second })", (x, y, k) => k.shade(k.box(x - 50, y - 32, 100, 64), { second: true })], ["ground(x0, x1, y)", (x, y, k) => k.ground(x - 80, x + 80, y)],
  ]],
  ["Circuits: draw wire() first, then comp(kind, x, y)", 6, 110, ["cell", "battery", "resistor", "variable", "thermistor", "ldr", "lamp", "ammeter", "voltmeter", "motor", "switch", "closed", "capacitor", "diode", "led", "supply"].map((c) => [`"${c}"`, (x, y, k) => k.wire([[x - 70, y + 8], [x + 70, y + 8]]) + k.comp(c, x, y + 8)])],
  ["Mechanics", 5, 176, [
    ["crate(x, base)", (x, y, k) => k.ground(x - 60, x + 60, y + 40) + k.crate(x, y + 40)], ["trolley(x, base)", (x, y, k) => k.ground(x - 70, x + 70, y + 40) + k.trolley(x, y + 40)], ["slope(incline(…)), crateOn(…)", (x, y, k) => { const s = k.incline(x - 80, y + 40, 170, 25); return k.slope(s) + k.crateOn(s, 90, 50, 34); }],
    ["spring(a, b), mass(x, top)", (x, y, k) => k.hangingFrom(x - 40, x + 40, y - 54) + k.spring([x, y - 54], [x, y + 8]) + k.mass(x, y + 8, { h: 30 })], ["pulley(x, y)", (x, y, k) => k.pulley(x, y)],
    ["ruler(x, y, w).body", (x, y, k) => k.ruler(x - 100, y - 20, 200, { to: 4 }).body], ["lightGate(x, base)", (x, y, k) => k.ground(x - 40, x + 40, y + 46) + k.lightGate(x, y + 46)], ["pencilPot(x, base)", (x, y, k) => k.pencilPot(x, y + 52, 60)], ["book(x, base, w, h)", (x, y, k) => k.book(x - 60, y + 30, 120, 34)], ["meterBox(x, base, s)", (x, y, k) => k.meterBox(x - 10, y + 48, "1.20 s")],
  ]],
  ["Bench and glassware", 5, 196, [
    ["beaker(x, base)", (x, y, k) => k.beaker(x, y + 70)], ["conical(x, base)", (x, y, k) => k.conical(x, y + 70)], ["testTube(x, top)", (x, y, k) => k.testTube(x, y - 66)], ["cylinder(x, base)", (x, y, k) => k.cylinder(x, y + 72)], ["thermometer(x, top)", (x, y, k) => k.thermometer(x, y - 78, 150)],
    ["bunsen(x, base)", (x, y, k) => k.bunsen(x, y + 70)], ["tripod(x, base)", (x, y, k) => k.tripod(x, y + 60)], ["stand(x, base, top, armY, armX)", (x, y, k) => k.stand(x - 30, y + 72, y - 80, y - 40, x + 60)], ["burette(x, top, h)", (x, y, k) => k.burette(x, y - 80, 104, { fillTo: y - 54, divisions: 7 })], ["gasSyringe(x, y)", (x, y, k) => k.gasSyringe(x - 96, y, { w: 120 })],
    ["bung(x, y)", (x, y, k) => k.bung(x, y)], ["tube(pts)", (x, y, k) => k.tube([[x - 70, y + 50], [x - 70, y - 30], [x + 70, y - 30], [x + 70, y + 30]])], ["heat(x, y)", (x, y, k) => k.heat(x, y + 20)], ["flame(x, base)", (x, y, k) => k.flame(x, y + 30, 70)], ["pencil(x, y)", (x, y, k) => k.pencil(x - 40, y + 30, 100)],
  ]],
  ["Biology", 5, 130, [
    ["nucleus(x, y)", (x, y, k) => k.nucleus(x, y)], ["chloroplast(x, y)", (x, y, k) => k.chloroplast(x, y, 0, 1.6)], ["mitochondrion(x, y)", (x, y, k) => k.mitochondrion(x, y, 0, 1.4)], ["phospholipid(x, y)", (x, y, k) => k.phospholipid(x, y - 24)], ["bilayer(x0, x1, y)", (x, y, k) => k.bilayer(x - 80, x + 80, y)],
  ]],
  ["Chemistry", 5, 110, [
    ['atom(x, y, "C")', (x, y, k) => k.atom(x, y, "CH_3")], ["bond(a, b)", (x, y, k) => k.bond([x - 60, y], [x, y]) + k.bond([x, y], [x + 60, y], { order: 2 }) + k.atom(x - 60, y, "C") + k.atom(x, y, "C") + k.atom(x + 60, y, "O")], ["curly(a, via, b)", (x, y, k) => k.curly([x - 50, y + 16], [x, y - 50], [x + 50, y + 16])], ["lonePair(x, y, deg)", (x, y, k) => k.atom(x, y, "O") + k.lonePair(x, y, 90) + k.lonePair(x, y, 180)], ["electron(x, y, kind)", (x, y, k) => k.electron(x - 20, y) + k.electron(x + 20, y, "cross")],
  ]],
  ["Steps, trees and logic", 5, 110, [
    ["card(x, y, w, h, s)", (x, y, k) => k.card(x, y, 120, 48, "step")], ["node(x, y, s)", (x, y, k) => k.node(x, y, "7")], ...["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"].map((g) => [`gate("${g}", x, y)`, (x, y, k) => { const q = k.gate(g, x, y); return k.wire([q.out, [x + 70, y]]) + (g === "NOT" ? k.wire([[x - 70, y], q.in]) : k.wire([[x - 70, y - 13], q.a]) + k.wire([[x - 70, y + 13], q.b])) + q.body; }]),
  ]],
  ["Icons", 5, 110, [["idea", "icons.idea(x, y)"], ["worked", "icons.worked(x, y)"], ["tip", "icons.tip(x, y)"], ["slip", "icons.slip(x, y)"]].map(([n, s]) => [s, (x, y, k) => k.icons[n](x, y)])],
];

// Each shape on its own small axes, with the axis limits the guide gives.
const sketch = (name, call, x = [0, 10], y = [0, 10]) => [name.includes("{") ? name : `curves.${name}`, (cx, cy, k) => { const g = k.plot({ x, y, at: [cx - 84, cy - 40, 168, 100], crossAt: y[0] < 0 && y[0] === -y[1] ? 0 : y[0] }); return [g.frame, g.curve(call(k.curves))]; }];
SECTIONS.push(["Ready-made curves, for g.curve()", 4, 150, [
  ...["enzymeTemperature", "enzymePh", "saturation", "limitingFactor"].map((n) => sketch(n, (c) => c[n])), sketch("oxygen()", (c) => c.oxygen(), [0, 14], [0, 100]), sketch("population", (c) => c.population), sketch("actionPotential", (c) => c.actionPotential, [0, 5], [-90, 50]),
  ...["decay", "charging", "growth", "inverse", "inverseSquare"].map((n) => sketch(n, (c) => c[n])), sketch("lamp", (c) => c.lamp, [-10, 10], [-10, 10]), sketch("diode", (c) => c.diode, [-10, 10], [-10, 10]), sketch("resonance()", (c) => c.resonance()), sketch("damped", (c) => c.damped, [0, 10], [-10, 10]),
  sketch("boltzmann()", (c) => c.boltzmann()), sketch("titration()", (c) => c.titration(), [0, 50], [0, 14]), sketch('titration({ acid: "weak" })', (c) => c.titration({ acid: "weak" }), [0, 50], [0, 14]), sketch('titration({ alkali: "weak" })', (c) => c.titration({ alkali: "weak" }), [0, 50], [0, 14]),
  ...["averageCost", "averageVariableCost", "marginalCost"].map((n) => sketch(n, (c) => c[n])),
]]);

const PAGES = [[0, 1, 2], [3, 4], [5, 6], [7, 8, 9], [10]];
export const partsPages = PAGES.length;

export function partsSheet(style, page) {
  const W = 1400, sections = PAGES[page - 1].map((i) => SECTIONS[i]);
  let H = 30;
  for (const [, per, h, cells] of sections) H += 62 + Math.ceil(cells.length / per) * (h + 40);
  return figure({
    id: `parts-${style}-${page}`, use: "sheet", style, size: [W, H], title: `Parts in ${style === "desk" ? "Desk ink" : "Two-ink plate"}, page ${page}`, desc: "Each ready-made part with the call that draws it.",
    draw: (k) => {
      let y = 30;
      return sections.map(([title, per, h, cells]) => {
        const top = y, w = W / per;
        y += 62 + Math.ceil(cells.length / per) * (h + 40);
        return [k.text(30, top + 30, title, { bold: true, size: 32 }), k.stroke([[30, top + 44], [W - 30, top + 44]], { c: "soft", w: 1.5 }), cells.map(([call, draw], i) => {
          const cx = (i % per) * w + w / 2, cy = top + 62 + Math.floor(i / per) * (h + 40) + h / 2;
          return [draw(cx, cy, k), k.text(cx, cy + h / 2 + 18, call, { at: "middle", size: 21 })];
        })];
      });
    },
  });
}
