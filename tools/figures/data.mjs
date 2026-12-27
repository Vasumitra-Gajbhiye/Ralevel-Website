// Node entry point for validated course data. Use the same kit as fig.mjs.
import { figure } from "./kit/index.mjs";
import { compile } from "./kit/compile.mjs";
import { check } from "./kit/check.mjs";
import { QUANTITIES } from "./kit/tokens.mjs";

function graph(k, p, colour) {
  const onAxis = (value, [a, b]) => {
    if (!(value >= a && value <= b)) throw new Error("Keep graph data inside the axes.");
    return value;
  };
  const data = ([x, y]) => [onAxis(x, p.x), onAxis(y, p.y)];
  for (const axis of ["x", "y"]) {
    for (const tick of p[axis + "Ticks"] ?? []) onAxis(Array.isArray(tick) ? tick[0] : tick, p[axis]);
  }
  if (p.crossAt != null) onAxis(p.crossAt, p.y);
  const g = k.plot(p);
  const line = { c: colour(p) };
  const curves = (p.curves ?? []).map((c) => {
    const shape = k.curves[c.name];
    const fn = c.name === "titration" ? shape({ acid: c.acid, alkali: c.alkali })
      : ["oxygen", "resonance", "boltzmann"].includes(c.name) ? shape(c.parameter) : shape;
    const from = onAxis(c.from ?? fn.from ?? p.x[0], p.x);
    const to = onAxis(c.to ?? fn.to ?? p.x[1], p.x);
    if (from >= to) throw new Error("A curve must end after it starts.");
    const bounded = (x) => onAxis(fn(x), p.y);
    const result = g.curve(bounded, { from, to, c: colour(c) ?? line.c });
    if (!c.tangent) return result;
    const { x, reach } = c.tangent;
    const h = (p.x[1] - p.x[0]) / 1e4;
    const slope = (bounded(x + h) - bounded(x - h)) / (2 * h);
    for (const d of [-reach, reach]) data([x + d, bounded(x) + d * slope]);
    return [result, g.tangent(bounded, x, reach)];
  });
  return [
    (p.areas ?? []).map(({ points, floor = p.crossAt ?? p.y[0], second }) =>
      k.shade(g.area(points.map(data), undefined, undefined, onAxis(floor, p.y)), { second })),
    g.frame,
    (p.bars ?? []).map(({ from, to, height, shade }) =>
      g.bar(onAxis(from, p.x), onAxis(to, p.x), shade ? "shade" : "plain", onAxis(height, p.y))),
    (p.guides ?? []).map((points) => g.line(points.map(data), { dash: true, c: "ink" })),
    p.lines.map((points) => g.line(points.map(data), line)),
    curves,
    (p.dots ?? []).map((point) => g.dot(...data(point), line)),
  ];
}

function draw(k, parts) {
  const colour = ({ quantity, focus }) => k.desk ? QUANTITIES[quantity]?.c : focus ? "cyan" : undefined;
  const tint = (p) => k.desk && colour(p) && colour(p) !== "ink" ? colour(p) + "Tint" : undefined;
  const ink = (p) => colour(p) && colour(p) !== "ink" ? colour(p) + "Text" : undefined;
  const calls = {
    plot: (p) => graph(k, p, colour),
    ball: (p) => k.ball(...p.centre, p.radius, p.material, { ghost: p.ghost }),
    disc: (p) => k.disc(...p.centre, p.radius, p.material),
    arrow: (p) => k.arrow(p.from, p.to, p.quantity, p),
    dim: (p) => k.dim(p.from, p.to, p.label, { c: colour(p), side: p.side }),
    angle: (p) => k.angle(p.at, p.from, p.to, p.label, { put: p.put }),
    text: (p) => k.text(...p.at, p.label, { at: p.align, bold: p.bold, c: ink(p) }),
    tag: (p) => k.tag(...p.at, p.label, { c: p.paper ? "card" : tint(p), ink: !k.desk ? ink(p) : undefined }),
    name: (p) => k.name(...p.at, p.label, p.to, { from: p.from, dot: p.dot, c: tint(p), ink: !k.desk ? ink(p) : undefined }),
    comp: (p) => k.comp(p.kind, ...p.at, { ...p, ink: ink(p) }),
    ground: (p) => k.ground(...p.x, p.y, { to: p.to }),
    hangingFrom: (p) => k.hangingFrom(...p.x, p.y),
    wall: (p) => k.wall(p.x, ...p.y, { side: p.side }),
    trolley: (p) => k.trolley(...p.at, p.width),
    slope: (p) => {
      const s = k.incline(...p.at, p.length, p.degrees);
      return [k.slope(s), p.crateAt != null && k.crateOn(s, p.crateAt)];
    },
    stand: (p) => k.stand(...p.at, p.top, p.arm[1], p.arm[0]),
    thermometer: (p) => k.thermometer(...p.at, p.height, p.level),
    burette: (p) => k.burette(...p.at, p.height, { fillTo: p.fillTo }),
    gasSyringe: (p) => k.gasSyringe(...p.at, { w: p.width, out: p.out }),
    meterBox: (p) => k.meterBox(...p.at, p.reading, { w: p.width, h: p.height }),
    ruler: (p) => k.ruler(...p.at, p.width, p).body,
  };
  for (const key of ["line", "curve", "stroke"]) calls[key] = (p) => k[key](p.points, { dash: p.dash, c: colour(p) });
  for (const key of ["shape", "blob"]) calls[key] = (p) => k[key](p.points, p.material);
  for (const key of ["wire", "tube"]) calls[key] = (p) => k[key](p.points);
  for (const key of ["block", "rod", "crate"]) calls[key] = (p) => k[key](...p.at, p.width, p.height, p.material);
  for (const key of ["guide", "link", "spring", "ray"]) calls[key] = (p) => k[key](p.from, p.to, { focus: p.focus });
  for (const key of ["joint", "lightGate", "mass", "bung", "tripod", "bunsen", "flame", "heat"]) calls[key] = (p) => k[key](...p.at);
  for (const key of ["pulley", "ring"]) calls[key] = (p) => k[key](...p.at, p.radius);
  for (const key of ["beaker", "testTube", "conical", "cylinder"]) calls[key] = (p) => k[key](...p.at, { w: p.width, h: p.height, level: p.level });
  return parts.map((p) => {
    if (!Object.hasOwn(calls, p.part)) throw new Error("Unknown part.");
    return calls[p.part](p);
  });
}

export function dataFigure({ parts, height = 400, ...brief }) {
  return figure({ ...brief, size: [640, height], draw: (kit) => draw(kit, parts) });
}

// A reused drawing can give away a different answer. Check the labels before
// outlining, without compiling another SVG or changing the saved brief.
export function checkSourceAnswers(source, answer) {
  const { errors, notes } = check(dataFigure({ ...source, answer }));
  return { errors: errors.filter((s) => /^(answer|drawing):/.test(s)), notes };
}

export function renderSource(source) {
  const fig = dataFigure(source);
  let svg = "";
  try { svg = compile(fig); } catch { /* check reports the drawing fault with context */ }
  const kb = Math.ceil(Buffer.byteLength(svg) / 1024);
  const { errors, notes } = check(fig, { final: svg, kb });
  return { svg, errors, notes };
}
