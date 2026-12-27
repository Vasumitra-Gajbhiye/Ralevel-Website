// Ready-made objects, the same calls in both styles. Standing things take (x, base): their middle and the surface they stand on.
import { MATERIALS } from "./tokens.mjs";

export function makeParts(k) {
  const { shade, desk, f, box, oval, roundBox, spin, lerp, dist, polar, line, curve, stroke, fill, shape, blob, disc, rod, block, ball, text, measure, guide, tag, arrow, hatch, fade, colour } = k;
  const thin = desk ? 2 : 1.1;
  const tick = (a, b, w = thin) => stroke([a, b], { w, amp: 0 });

  // ---- graphs ------------------------------------------------------------------------------------
  /**
   * Axes to scale. Everything drawn on the graph goes through its methods, in data values, so the picture is always true.
   * x, y: [min, max]. at: [left, top, width, height]. xTicks / yTicks: values, or [value, "label"] pairs.
   */
  function plot({ x, y, at = [92, 56, 500, 280], xName = "", yName = "", xTicks = [], yTicks = [], grid = [], zero = false, crossAt = y[0], size = k.SIZE.size - (k.SIZE.size > 25 ? 0 : desk ? 1 : 2) }) {
    const [L, T, W, H] = at, B = T + H, R = L + W;
    const X = (v) => L + ((v - x[0]) / (x[1] - x[0])) * W, Y = (v) => B - ((v - y[0]) / (y[1] - y[0])) * H;
    const p = (a, b) => [X(a), Y(b)], base = Y(crossAt), pair = (t) => (Array.isArray(t) ? t : [t, String(t)]);
    const steps = ([a, b], s) => (s ? Array.from({ length: Math.floor(b / s + 1e-6) - Math.ceil(a / s - 1e-6) + 1 }, (_, i) => (Math.ceil(a / s - 1e-6) + i) * s) : []);
    let gridD = "";
    for (const v of steps(x, grid[0])) gridD += `M${f(X(v))} ${f(T)}V${f(B)}`;
    for (const v of steps(y, grid[1])) gridD += `M${f(L)} ${f(Y(v))}H${f(R)}`;
    const gridMark = gridD ? `<path d="${gridD}" fill="none" stroke="${colour(desk ? "grid" : "hair")}" stroke-width="${desk ? 1.5 : 0.8}" role="grid"/>` : "";
    const xt = xTicks.map(pair), yt = yTicks.map(pair);
    const marks = [
      ...xt.map(([v, s]) => tick([X(v), base - (desk ? 6 : 0)], [X(v), base + 7], desk ? 2.6 : 1.5) + text(X(v), base + size + 11, s, { size, at: "middle", as: "tick" })),
      ...yt.map(([v, s]) => tick([L - 7, Y(v)], [L + (desk ? 6 : 0), Y(v)], desk ? 2.6 : 1.5) + text(L - 15, Y(v) + size * 0.34, s, { size, at: "end", as: "tick" })),
      zero ? text(L - 12, base + size * 0.9, "0", { size, at: "end", as: "tick" }) : "",
    ].join("");
    const top = T - 14, end = R + 14;
    const axes = desk
      ? stroke([[L, B + 4], [L, top]], {}) + stroke([[L - 8, top + 14], [L, top], [L + 8, top + 14]], { amp: 0, step: 60 }) + stroke([[L - 4, base], [end, base]], {}) + stroke([[end - 14, base - 8], [end, base], [end - 14, base + 8]], { amp: 0, step: 60 })
      : arrow([L, B], [L, top - 4], "plain", { weight: "part" }) + arrow([L, base], [end + 4, base], "plain", { weight: "part" });
    const names = (yName ? text(Math.max(14, L - 60), top - 14, yName, { size, bold: desk }) : "")
      + (xName ? text(end + 4, base + (xt.length ? size * 2 + 16 : size + 13), xName, { size, at: "end", bold: desk }) : "");
    const span = (fn, a = x[0], b = x[1]) => k.sample(fn, a, b, 240).map(([u, v]) => p(u, v));
    const pts = (g, a, b) => (typeof g === "function" ? span(g, a, b) : g.map(([u, v]) => p(u, v)));
    const plotW = desk ? 6.5 : 3.2;
    const hue = (o) => o.c ?? (desk ? "cyan" : "ink");
    return {
      X, Y, p, left: L, right: R, top: T, bottom: B, base,
      frame: gridMark + axes + marks + names,
      /** y = fn(x), computed. */
      curve: (fn, o = {}) => stroke(span(fn, o.from ?? fn.from, o.to ?? fn.to), { w: plotW, amp: 0.4, step: 13, ...o, c: hue(o) }),
      /** Straight segments through data points. */
      line: (data, o = {}) => line(pts(data), { w: plotW, amp: 0.6, ...o, c: hue(o) }),
      /** The outline of the area between a line (or function) and the axis, for shade() or clip(). */
      area: (g, a, b, floor = crossAt) => { const q = pts(g, a, b); return [...q, [q.at(-1)[0], Y(floor)], [q[0][0], Y(floor)]]; },
      /** A marked point. */
      dot: (a, b, o = {}) => disc(X(a), Y(b), o.r ?? (desk ? 7 : 4.6), hue(o), { bare: true }),
      cross: (a, b, o = {}) => stroke([[X(a) - 7, Y(b) - 7], [X(a) + 7, Y(b) + 7]], { w: thin + 0.6, amp: 0, ...o }) + stroke([[X(a) + 7, Y(b) - 7], [X(a) - 7, Y(b) + 7]], { w: thin + 0.6, amp: 0, ...o }),
      /** Dashed guides from a point to both axes ("x", "y" or "xy"). */
      drop: (a, b, which = "xy") => (which.includes("x") ? guide(p(a, b), [X(a), base]) : "") + (which.includes("y") ? guide(p(a, b), [L, Y(b)]) : ""),
      /** The tangent to fn at x = a, `reach` data units each way. */
      tangent: (fn, a, reach, o = {}) => { const h = (x[1] - x[0]) / 1e4, m = (fn(a + h) - fn(a - h)) / (2 * h); return stroke([p(a - reach, fn(a) - m * reach), p(a + reach, fn(a) + m * reach)], { w: plotW * 0.72, amp: 0.5, ...o, c: o.c ?? (desk ? "coral" : "cyan") }); },
      bar: (a, b, c, h, o = {}) => (c === "shade" ? shade(box(X(a), Y(h), X(b) - X(a), Y(crossAt) - Y(h)), o) : "") + shape(box(X(a), Y(h), X(b) - X(a), Y(crossAt) - Y(h)), c === "shade" ? "none" : c, { flush: true, ...o }),
      /** Words at a data point, moved by dx, dy. */
      note: (a, b, s, { dx = 0, dy = 0, ...o } = {}) => text(X(a) + dx, Y(b) + dy, s, o),
    };
  }

  // ---- circuits ----------------------------------------------------------------------------------
  // Draw the loop with wire() first, then drop the components on it: each one hides the wire behind itself.
  const wireW = desk ? 3 : 1.7;
  const wire = (pts, o = {}) => stroke(pts, { w: wireW, amp: 0.5, ...o });
  const joint = (x, y) => disc(x, y, desk ? 5.5 : 4, "ink", { bare: true });
  const S = (pts, w = wireW) => stroke(pts, { w, amp: desk ? 0.4 : 0, step: 30 });
  const zig = {
    cell: () => k.mask(0, 0, 14, 44) + S([[-7, -20], [-7, 20]]) + S([[7, -10], [7, 10]], desk ? 6 : 4.5),
    battery: () => k.mask(0, 0, 54, 44) + [-27, 13].map((x) => S([[x, -20], [x, 20]]) + S([[x + 14, -10], [x + 14, 10]], desk ? 6 : 4.5)).join("") + stroke([[-13, 0], [13, 0]], { w: wireW, dash: desk ? "3 7" : "4 5", amp: 0 }),
    resistor: (c) => shape(box(-32, -11, 64, 22), c ?? "card", { flush: true }),
    variable: (c) => zig.resistor(c) + arrowLine([-26, 26], [28, -28]),
    thermistor: (c) => zig.resistor(c) + S([[-34, 24], [-22, 24], [24, -24]]),
    ldr: (c) => zig.resistor(c) + arrowLine([-26, -44], [-10, -18]) + arrowLine([-4, -44], [12, -18]),
    lamp: (c) => blob(oval(0, 0, 20), c ?? "card", { flush: true }) + S([[-14, -14], [14, 14]]) + S([[14, -14], [-14, 14]]),
    ammeter: (c) => meter("A", c), voltmeter: (c) => meter("V", c), motor: (c) => meter("M", c),
    supply: () => k.mask(0, 0, 40, 20) + [-22, 22].map((x) => disc(x, 0, desk ? 5 : 3.6, "page")).join("") + S([[-28, -17], [-16, -17]]) + S([[-22, -23], [-22, -11]]) + S([[16, -17], [28, -17]]),
    switch: () => k.mask(0, -6, 50, 34) + disc(-24, 0, desk ? 5 : 3.6, "page") + disc(24, 0, desk ? 5 : 3.6, "page") + S([[-20, -2], [19, -20]]),
    closed: () => k.mask(0, 0, 50, 12) + S([[-24, 0], [24, 0]]) + disc(-24, 0, desk ? 5 : 3.6, "page") + disc(24, 0, desk ? 5 : 3.6, "page"),
    capacitor: () => k.mask(0, 0, 16, 44) + S([[-8, -20], [-8, 20]], desk ? 4.5 : 2.6) + S([[8, -20], [8, 20]], desk ? 4.5 : 2.6),
    diode: () => shape([[-14, -15], [14, 0], [-14, 15]], "card", { flush: true }) + S([[14, -16], [14, 16]]) + S([[-14, 0], [14, 0]]),
    led: () => zig.diode() + arrowLine([0, -22], [14, -42]) + arrowLine([14, -18], [28, -38]),
  };
  const meter = (s, c) => blob(oval(0, 0, 21), c ?? "card", { flush: true }) + text(0, 9, s, { at: "middle", bold: true, size: 25, as: "symbol" });
  const arrowLine = (a, b) => { const L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], h = 9, q = (s) => [b[0] - u[0] * h - u[1] * s * 5, b[1] - u[1] * h + u[0] * s * 5]; return S([a, b], desk ? 2.4 : 1.4) + stroke([q(1), b, q(-1)], { w: desk ? 2.4 : 1.4, amp: 0, step: 60 }); };
  /**
   * A circuit component centred on (x, y), lying along the wire. dir "v" turns it onto an upright wire.
   * label goes on `side`: "above", "below", "left" or "right". Cell and battery: the long plate is on the left (or at the bottom when turned; flip to swap).
   */
  function comp(kind, x, y, { dir = "h", label, side = dir === "h" ? "above" : "right", c, flip = false, ink, away = 0 } = {}) {
    if (!zig[kind]) throw new Error(`comp(): no component "${kind}". There are: ${Object.keys(zig).join(", ")}.`);
    const letter = { ammeter: "A", voltmeter: "V", motor: "M" }[kind];
    const deg = (dir === "v" ? -90 : 0) + (flip ? 180 : 0);
    const body = k.move(x, y, letter ? zig[kind](c) : k.turn(deg, [0, 0], zig[kind](c)));
    if (!label) return body;
    const reach = { resistor: 11, variable: 28, thermistor: 25, ldr: 44, lamp: 20, ammeter: 21, voltmeter: 21, motor: 21, led: 42, supply: 24 }[kind] ?? 20, long = 34, m = measure(label, { bold: true });
    const across = side === "above" || side === "below", d = (across === (dir === "h") ? reach : long) + 12 + away;
    const pos = { above: [x, y - d - (m.lines - 1) * m.lh, "middle"], below: [x, y + d + k.SIZE.size * 0.72, "middle"], left: [x - d, y + 8 - ((m.lines - 1) * m.lh) / 2, "end"], right: [x + d, y + 8 - ((m.lines - 1) * m.lh) / 2, "start"] }[side];
    return body + text(pos[0], pos[1], label, { at: pos[2], bold: true, c: ink });
  }

  // ---- mechanics ---------------------------------------------------------------------------------
  /** A crate standing on a surface; with a slope from incline(), it sits on the slope at distance d. */
  const crate = (x, base, w = 70, h = 54, c = "plain") => (desk ? shape(box(x - w / 2, base - h, w, h), c) + tick([x - w / 2 + 6, base - h + 13], [x + w / 2 - 6, base - h + 12]) : block(x - w / 2, base - h, w, h, c, { depth: Math.min(20, h * 0.4) }));
  const crateOn = (slope, d, w = 76, h = 52, c = "plain") => { const q = [slope.at(d - w / 2, 0), slope.at(d + w / 2, 0), slope.at(d + w / 2, h), slope.at(d - w / 2, h)]; return shape(q, c, { flush: true }) + (desk ? "" : hatch([slope.at(d + w / 4, 0), slope.at(d + w / 2, 0), slope.at(d + w / 2, h), slope.at(d + w / 4, h)], { gap: 5, angle: 45 })); };
  const slope = (s, c = "wood") => shape(s.outline, c) + (desk ? "" : hatch(s.outline, { gap: 8, angle: -s.deg, w: 0.8 }));
  const trolley = (x, base, w = 96, c = "warm") => {
    const wheel = (q) => (desk ? blob(oval(q, base - 11, 11), "ink", { flush: true }) + disc(q, base - 11, 4, "cyanTint", { bare: true }) : ball(q, base - 11, 11));
    return (desk ? shape(box(x - w / 2, base - 46, w, 28), c) : block(x - w / 2, base - 46, w, 28, c, { depth: 16 })) + wheel(x - w * 0.28) + wheel(x + w * 0.28);
  };
  /** A coil spring between two points. */
  function spring(a, b, { coils = 8, r = 12, c = "ink" } = {}) {
    const L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], end = Math.min(14, L * 0.12), pts = [];
    for (let i = 0; i <= coils * 14; i++) { const t = i / (coils * 14), d = end + (L - 2 * end) * t + Math.sin(t * coils * 2 * Math.PI) * 4, s = r * Math.cos(t * coils * 2 * Math.PI - Math.PI / 2); pts.push([a[0] + u[0] * d + n[0] * s, a[1] + u[1] * d + n[1] * s]); }
    return stroke([a, ...pts, b], { c, w: desk ? 2.8 : 1.6, amp: 0.1, step: 5 });
  }
  const pulley = (x, y, r = 26) => (desk ? blob(oval(x, y, r), "metal", { flush: true }) + blob(oval(x, y, r * 0.62), "paper", { flush: true, w: 2.2 }) : `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${colour("page")}" stroke="${colour("ink")}" stroke-width="1.7"/>` + k.dots(oval(x, y, r * 0.95), { c: "ink", size: 0.9, gap: 5 }) + disc(x, y, r * 0.55, "page")) + disc(x, y, 4, "ink", { bare: true });
  /** A slotted mass hanging from (x, top). */
  const mass = (x, top, { w = 46, h = 40, c = "metal" } = {}) => tick([x, top], [x, top + 14], desk ? 3 : 1.7) + (desk ? shape(box(x - w / 2, top + 14, w, h), c) : rod(x - w / 2, top + 14, w, h, c));
  /** A wall whose surface is at x. side 1 puts the solid part on the right of it, -1 on the left. */
  const wall = (x, y0, y1, { side = 1 } = {}) => stroke([[x, y0], [x, y1]], { as: "ground" }) + hatch(box(side > 0 ? x : x - 14, y0, 14, y1 - y0), { gap: desk ? 12 : 7, angle: -45, w: desk ? 2 : 1, c: "ink" });
  const hangingFrom = (x0, x1, y) => stroke([[x0, y], [x1, y]], { as: "ground" }) + hatch(box(x0, y - 12, x1 - x0, 12), { gap: desk ? 12 : 7, angle: -45, w: desk ? 2 : 1, c: "ink" });
  /** A ruler lying along the bottom edge y, marked from `from` to `to`. px(v) gives the x of a mark. */
  function ruler(x0, y, w, { from = 0, to = 10, every = 1, number = 2, h = 46, unit = "", size = desk ? 25 : 23 } = {}) {
    const px = (v) => x0 + 20 + ((v - from) / (to - from)) * (w - 40), n = Math.round((to - from) / every);
    const m = Array.from({ length: n + 1 }, (_, i) => { const v = +(from + i * every).toFixed(4), big = Math.abs(v / number - Math.round(v / number)) < 1e-6; return tick([px(v), y], [px(v), y + (big ? 15 : 9)], desk ? (big ? 2.6 : 1.8) : (big ? 1.5 : 0.9)) + (big ? text(px(v), y + 38, String(v), { at: "middle", size, as: "tick" }) : ""); }).join("");
    return { px, body: shape(box(x0, y, w, h), "wood", { flush: true }) + m + (unit ? text(x0 + w - 10, y + h + 26, unit, { at: "end", as: "tick" }) : "") };
  }
  const lightGate = (x, base, h = 74) => shape(box(x - 5, base - h, 10, h), "metal", { flush: true }) + shape(box(x - 17, base - h - 16, 34, 20), "dark", { flush: true }) + disc(x, base - h - 6, 3.6, "page", { bare: true });

  // ---- bench and glassware -----------------------------------------------------------------------
  /** A clamp stand. The arm is at height armY and reaches to armX. */
  const stand = (x, base, top, armY, armX) => {
    const s = armX > x ? 1 : -1, foot = desk ? shape([[x - 44, base - 16], [x + 44, base - 16], [x + 54, base], [x - 54, base]], "metal") : block(x - 46, base - 14, 92, 14, "page", { depth: 18 });
    return foot + rod(x - 6, top, 12, base - top - (desk ? 16 : 14), "metal") + rod(Math.min(x, armX), armY - 5, Math.abs(armX - x), 10, "plain") + shape(box(x - 14 - (s < 0 ? 2 : 0), armY - 15, 30, 30), desk ? "cyanTint" : "page", { flush: true });
  };
  const shine = (a, b) => (desk ? "" : tick(a, b, 0.9));
  const surface = (x0, x1, y, c) => (desk ? stroke([[x0, y], [lerp([x0, y], [x1, y], 0.35)[0], y + 2], [lerp([x0, y], [x1, y], 0.7)[0], y - 2], [x1, y]], { w: 2.4, c: c ?? "ink", amp: 0.2 }) : tick([x0, y], [x1, y], 1.3) + "");
  const liquidIn = (pts, c) => fill(pts, c) + (desk || c !== "wash" ? "" : hatch(pts, { gap: 7, angle: 0, w: 0.8 }));
  function beaker(x, base, { w = 110, h = 124, level = 0.55, c = "liquid" } = {}) {
    const L = x - w / 2, R = x + w / 2, T = base - h, y = base - h * level, wall = desk ? 5 : 3;
    return (level ? liquidIn([[L + wall, y], [R - wall, y], [R - wall, base - wall], [L + wall, base - wall]], c) + surface(L + wall, R - wall, y) : "")
      + stroke([[L - 9, T - 4], [L, T + 6], [L, base - 3], [L + 5, base], [R - 5, base], [R, base - 3], [R, T]], { w: desk ? 3.2 : 1.8, amp: 0.5 }) + shine([R - 12, T + 14], [R - 12, base - 16]);
  }
  function conical(x, base, { w = 124, h = 124, level = 0.34, c = "liquid", neck = 15 } = {}) {
    const T = base - h, sh = T + h * 0.26, at = (y) => (y < sh ? neck : neck + ((w / 2 - 4 - neck) * (y - sh)) / (base - 12 - sh)), y = base - h * level;
    return (level ? liquidIn([[x - at(y) + 2, y], [x + at(y) - 2, y], [x + w / 2 - 6, base - 11], [x + w / 2 - 11, base - 3], [x - w / 2 + 11, base - 3], [x - w / 2 + 6, base - 11]], c) + surface(x - at(y) + 2, x + at(y) - 2, y) : "")
      + stroke([[x - neck - 5, T], [x - neck, T + 5], [x - neck, sh], [x - w / 2 + 2, base - 12], [x - w / 2 + 9, base], [x + w / 2 - 9, base], [x + w / 2 - 2, base - 12], [x + neck, sh], [x + neck, T + 5], [x + neck + 5, T]], { w: desk ? 3.2 : 1.8, amp: 0.4 }) + shine([x + neck + 7, sh + 18], [x + w / 2 - 18, base - 20]);
  }
  function testTube(x, top, { w = 30, h = 130, level = 0.5, c = "liquid" } = {}) {
    const r = w / 2, B = top + h, cup = oval(x, B - r, r, r, 0, 180, 14), inner = oval(x, B - r, r - 2, r - 2, 0, 180, 14), y = B - h * level;
    return (level ? liquidIn([[x - r + 2, y], [x + r - 2, y], ...inner], c) + surface(x - r + 2, x + r - 2, y) : "") + stroke([[x + r + 5, top - 2], [x + r, top + 5], ...cup, [x - r, top + 5], [x - r - 5, top - 2]], { w: desk ? 3 : 1.7, amp: 0.25 });
  }
  /** A burette from `top`, `h` long to its tap. fillTo is the height of the liquid's surface. */
  function burette(x, top, h, { fillTo = top + 40, c = "liquid", divisions = 12 } = {}) {
    const B = top + h;
    return fill(box(x - 10, fillTo, 20, B - fillTo), c) + shape(box(x - 12, top, 24, h), "none") + Array.from({ length: divisions }, (_, i) => tick([x - 12, top + 18 + (i * (h - 36)) / (divisions - 1)], [x - (i % 4 ? 5 : 0), top + 18 + (i * (h - 36)) / (divisions - 1)], desk ? 2 : 1)).join("")
      + stroke(oval(x, fillTo - 3, 10, 6, 0, 180, 10), { w: desk ? 2.4 : 1.6, amp: 0 }) + shape([[x - 5, B], [x + 5, B], [x + 2.5, B + 46], [x - 2.5, B + 46]], c, { flush: true }) + rod(x - 24, B + 12, 48, 11, desk ? "coralTint" : "page", { flush: true });
  }
  const cylinder = (x, base, { w = 44, h = 150, level = 0.5, c = "liquid", divisions = 9 } = {}) => {
    const T = base - h, y = base - 10 - (h - 24) * level;
    return fill([[x - w / 2 + 2, y], [x + w / 2 - 2, y], [x + w / 2 - 2, base - 11], [x - w / 2 + 2, base - 11]], c) + stroke(oval(x, y - 4, w / 2 - 2, 6, 0, 180, 12), { w: desk ? 2.4 : 1.4, amp: 0 })
      + stroke([[x - w / 2 - 6, T - 3], [x - w / 2, T + 4], [x - w / 2, base - 10]], { w: desk ? 3 : 1.7 }) + stroke([[x + w / 2, T], [x + w / 2, base - 10]], { w: desk ? 3 : 1.7 }) + shape(box(x - w / 2 - 14, base - 10, w + 28, 10), "metal", { flush: true })
      + Array.from({ length: divisions }, (_, i) => tick([x + w / 2 - (i % 2 ? 10 : 17), base - 22 - (i * (h - 44)) / (divisions - 1)], [x + w / 2 - 2, base - 22 - (i * (h - 44)) / (divisions - 1)], desk ? 2 : 1)).join("");
  };
  /** A syringe lying on its side, for collecting gas. `out` 0 to 1 is how far the plunger is pushed out. */
  const gasSyringe = (x, y, { w = 170, h = 40, out = 0.5 } = {}) => {
    const px = x + 10 + (w - 34) * out;
    return fill(box(x, y - h / 2, px - x, h), desk ? "cyanTint" : "wash") + rod(px + 10, y - 5, w - (px - x) + 40, 10, "metal") + shape(box(px, y - h / 2 + 3, 12, h - 6), "dark", { flush: true }) + shape(box(px + w - (px - x) + 50, y - h / 2 + 2, 9, h - 4), "metal", { flush: true })
      + shape(box(x, y - h / 2, w, h), "none") + Array.from({ length: 9 }, (_, i) => tick([x + 18 + i * ((w - 36) / 8), y - h / 2], [x + 18 + i * ((w - 36) / 8), y - h / 2 + (i % 2 ? 8 : 14)], desk ? 2 : 1)).join("") + tick([x - 26, y], [x, y], desk ? 5 : 3);
  };
  const bung = (x, y, w = 34) => shape([[x - w / 2, y - 14], [x + w / 2, y - 14], [x + w / 2 - 4, y + 8], [x - w / 2 + 4, y + 8]], desk ? "coralTint" : "page", { flush: true }) + (desk ? "" : hatch([[x - w / 2, y - 14], [x + w / 2, y - 14], [x + w / 2 - 4, y + 8], [x - w / 2 + 4, y + 8]], { gap: 4 }));
  /** A tube bent through the points given, drawn as two walls. */
  const tube = (pts, { r = 5 } = {}) => curveBand(pts, r);
  function curveBand(pts, r) {
    const q = pts.length > 14 ? pts : pts.flatMap((p, i) => (i && i < pts.length - 1 ? k.bend(lerp(p, pts[i - 1], Math.min(0.45, 16 / dist(p, pts[i - 1]))), p, lerp(p, pts[i + 1], Math.min(0.45, 16 / dist(p, pts[i + 1]))), 6) : [p]));
    const side = (s) => q.map((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], L = dist(a, b) || 1; return [p[0] - ((b[1] - a[1]) / L) * r * s, p[1] + ((b[0] - a[0]) / L) * r * s]; });
    const [m, n] = [side(1), side(-1)];
    return fill([...m, ...n.reverse()], "page") + stroke(side(1), { w: desk ? 2.4 : 1.3, amp: 0.2 }) + stroke(side(-1), { w: desk ? 2.4 : 1.3, amp: 0.2 });
  }
  const thermometer = (x, top, h = 190, level = 0.5) => shape(roundBox(x - 6, top, 12, h - 14, 5.5), "card", { flush: true, w: desk ? 2.6 : 1.5, bare: true }) + stroke(roundBox(x - 6, top, 12, h - 14, 5.5), { w: desk ? 2.6 : 1.5, amp: 0 }) + disc(x, top + h - 10, 10, desk ? "teal" : "ink", { flush: true }) + stroke([[x, top + h - 14], [x, top + (h - 20) * (1 - level)]], { w: desk ? 5 : 3, c: desk ? "teal" : "ink", amp: 0 }) + Array.from({ length: 7 }, (_, i) => tick([x + 6, top + 18 + i * ((h - 60) / 6)], [x + 12, top + 18 + i * ((h - 60) / 6)], desk ? 2 : 1)).join("");
  const flame = (x, base, h = 46) => blob([[x, base - h], [x + h * 0.26, base - h * 0.42], [x + h * 0.2, base - h * 0.08], [x, base], [x - h * 0.2, base - h * 0.08], [x - h * 0.26, base - h * 0.42]], desk ? "yellow" : "cyanTint", { flush: true }) + blob([[x, base - h * 0.5], [x + h * 0.11, base - h * 0.2], [x, base - 3], [x - h * 0.11, base - h * 0.2]], desk ? "cyanTint" : "page", { flush: true, w: thin });
  const bunsen = (x, base, h = 92) => flame(x, base - h + 2, 44) + rod(x - 8, base - h, 16, h - 12, "metal") + (desk ? shape([[x - 16, base - 12], [x + 16, base - 12], [x + 28, base], [x - 28, base]], "metal") : block(x - 26, base - 11, 52, 11, "page", { depth: 12 }));
  const tripod = (x, base, w = 130, h = 96) => stroke([[x - w / 2, base - h], [x - w / 2 - 12, base]], { w: desk ? 4 : 2.2 }) + stroke([[x + w / 2, base - h], [x + w / 2 + 12, base]], { w: desk ? 4 : 2.2 }) + rod(x - w / 2 - 8, base - h - 8, w + 16, 8, "metal", { flush: true });
  const heat = (x, y, s = "heat") => arrow([x, y], [x, y - 52], "change", { label: s, at: "tail" });
  /** A box with a display: timer, balance, multimeter. */
  const meterBox = (x, base, reading, { w = 150, h = 92, c = "wood" } = {}) => (desk ? shape(box(x - w / 2, base - h, w, h), c) : block(x - w / 2, base - h, w, h, "page", { depth: 26 })) + shape(box(x - w / 2 + 16, base - h + 14, w - 32, 44), desk ? "paper" : "wash", { flush: true }) + text(x, base - h + 46, reading, { at: "middle", bold: true, size: 27 }) + disc(x - w / 2 + 32, base - 17, desk ? 7 : 5.6, desk ? "coralTint" : "page", { flush: true }) + disc(x - w / 2 + 56, base - 17, desk ? 7 : 5.6, desk ? "indigoTint" : "ink", { flush: true });

  // ---- biology -----------------------------------------------------------------------------------
  const nucleus = (x, y, r = 42) => (desk ? blob(oval(x, y, r), "indigoTint") + disc(x - r * 0.15, y - r * 0.1, r * 0.34, "indigoMid", { flush: true }) : ball(x, y, r) + disc(x - r * 0.25, y - r * 0.25, r * 0.28, "ink", { bare: true }));
  const chloroplast = (x, y, deg = 0, s = 1) => k.turn(deg, [x, y], blob(oval(x, y, 27 * s, 14 * s), desk ? "green" : "cyanTint", { flush: !desk, w: desk ? 2.6 : 1.6 }), [-11, 0, 11].map((q) => tick([x + q * s, y - 8 * s], [x + q * s, y + 8 * s], desk ? 2.4 : 2.6)));
  const mitochondrion = (x, y, deg = 0, s = 1) => { const pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [x - 30 * s + 60 * s * t, y + Math.sin(t * Math.PI * 7) * 9 * s * Math.sin(Math.PI * Math.min(1, t * 1.02))]; }); return k.turn(deg, [x, y], blob(oval(x, y, 40 * s, 19 * s), desk ? "coralTint" : "wash", { flush: !desk }), stroke(oval(x, y, 34 * s, 14 * s), { w: thin, amp: 0.2 }), stroke(pts, { w: thin, amp: 0.1, step: 5 })); };
  /** One phospholipid: head at (x, y), tails pointing down, or up with dir -1. */
  const phospholipid = (x, y, dir = 1, { r = 10, tail = 34 } = {}) => curve([[x - 4, y + dir * r], [x - 6, y + dir * (r + tail * 0.4)], [x - 3, y + dir * (r + tail)]], { w: desk ? 2.4 : 1.4 }) + curve([[x + 4, y + dir * r], [x + 6, y + dir * (r + tail * 0.4)], [x + 3, y + dir * (r + tail)]], { w: desk ? 2.4 : 1.4 }) + disc(x, y, r, desk ? "teal" : "cyanTint", { flush: true, w: desk ? 2.4 : 1.4 });
  /** A row of phospholipids, two deep, from x0 to x1 about the middle line y. Leave gaps for proteins: [[from, to], …]. */
  const bilayer = (x0, x1, y, { gaps = [], step = 24, half = 46 } = {}) => { let out = ""; for (let x = x0 + step / 2; x <= x1 - step / 2 + 1; x += step) if (!gaps.some(([a, b]) => x > a - 10 && x < b + 10)) out += phospholipid(x, y - half, 1, { tail: half - 14 }) + phospholipid(x, y + half, -1, { tail: half - 14 }); return out; };

  // ---- chemistry ---------------------------------------------------------------------------------
  /** An atom's symbol with room cleared around it. `on` is the colour behind it, if that isn't the page. */
  const atom = (x, y, s, { c, size = 28, on = "page" } = {}) => { const m = measure(s, { size, bold: true }); return fill(box(x - m.w / 2 - 4, y - size * 0.48, m.w + 8, size * 0.95), on, { as: "mask" }) + text(x, y + size * 0.35, s, { size, bold: true, at: "middle", c, as: "symbol" }); };
  /** A bond between two atom centres: order 1, 2 or 3. */
  const bond = (a, b, { order = 1, gap = 17, c = "ink", dash } = {}) => { const L = dist(a, b), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], [p, q] = [lerp(a, b, gap / L), lerp(b, a, gap / L)]; return Array.from({ length: order }, (_, i) => (i - (order - 1) / 2) * 7).map((d) => stroke([[p[0] + n[0] * d, p[1] + n[1] * d], [q[0] + n[0] * d, q[1] + n[1] * d]], { c, w: desk ? 3 : 1.8, amp: 0.4, dash })).join(""); };
  /** A curly arrow: two electrons move from a to b, bending through m. */
  const curly = (a, m, b, { c = desk ? "coral" : "cyan" } = {}) => { const pts = k.bend(a, m, b, 24), w = desk ? 4 : 2.4, e = pts.at(-1), d = pts.at(-4), L = dist(d, e), u = [(e[0] - d[0]) / L, (e[1] - d[1]) / L], H = 15, V = 7.5; const h = [e, [e[0] - u[0] * H - u[1] * V, e[1] - u[1] * H + u[0] * V], [e[0] - u[0] * H * 0.7, e[1] - u[1] * H * 0.7], [e[0] - u[0] * H + u[1] * V, e[1] - u[1] * H - u[0] * V]]; return stroke(pts.slice(0, -2), { c, w, amp: 0.3 }) + fill(h, c); };
  /** A lone pair beside an atom, `deg` round from the right. */
  const lonePair = (x, y, deg, { r = 23, c = "ink" } = {}) => { const m = polar([x, y], r, deg), t = polar([0, 0], 5.5, deg + 90); return disc(m[0] + t[0], m[1] + t[1], desk ? 3.6 : 3, c, { bare: true }) + disc(m[0] - t[0], m[1] - t[1], desk ? 3.6 : 3, c, { bare: true }); };
  /** An electron for dot-and-cross diagrams. */
  const electron = (x, y, kind = "dot", { c = "ink", r = desk ? 7 : 6 } = {}) => (kind === "dot" ? disc(x, y, r, c, { bare: true }) : [1, -1].map((d) => stroke([[x - r, y - r * d], [x + r, y + r * d]], { c, w: desk ? 3.4 : 2.2, amp: 0 })).join(""));

  // ---- flows, trees and tables of steps ----------------------------------------------------------
  /** A box with words centred in it. It checks that they fit. */
  function card(cx, cy, w, h, s, { c = "card", size = k.SIZE.size, bold = false, round = false, flush } = {}) {
    const m = measure(s, { size, bold });
    if (m.w > w - 14 || m.h > h - 6) throw new Error(`card(): "${s.replace(/\n/g, " / ")}" needs ${Math.ceil(m.w + 14)} × ${Math.ceil(m.h + 6)}, but the box is ${w} × ${h}. Widen the box, break the line with \\n or cut words.`);
    const b = [cx - w / 2, cy - h / 2, w, h];
    return (round ? blob(roundBox(...b, Math.min(h / 2, 20)), c, { flush }) : shape(box(...b), c, { flush })) + text(cx, cy - ((m.lines - 1) * m.lh) / 2 + size * 0.34, s, { size, bold, at: "middle", as: "card" });
  }
  /** A plain connector between steps, with an open head. */
  const link = (a, b, { mid, c = "ink", dash } = {}) => { const pts = mid ? k.bend(a, mid, b, 20) : [a, b], e = pts.at(-1), d = pts.at(mid ? -4 : -2), L = dist(d, e), u = [(e[0] - d[0]) / L, (e[1] - d[1]) / L], h = desk ? 12 : 11, w = desk ? 3 : 1.7, q = (s) => [e[0] - u[0] * h - u[1] * s * h * 0.62, e[1] - u[1] * h + u[0] * s * h * 0.62]; return stroke(pts, { c, w, dash, amp: 0.5 }) + (desk ? stroke([q(1), e, q(-1)], { c, w, amp: 0, step: 60 }) : fill([e, q(0.8), [e[0] - u[0] * h * 0.7, e[1] - u[1] * h * 0.7], q(-0.8)], c)); };
  /** A round node for trees, cycles and networks. */
  const node = (x, y, s, { r = 28, c = "plain" } = {}) => disc(x, y, r, c, { flush: true }) + text(x, y + 9, s, { at: "middle", bold: true, as: "card" });
  /** Logic gates, 74 wide, centred on (x, y). in: how many inputs. Returns the body and its pins. */
  function gate(kind, x, y) {
    const w = 60, h = 52, L = x - w / 2, T = y - h / 2, inv = /^N(AND|OR)$|^NOT$|^XNOR$/.test(kind), base = kind.replace(/^N(?=AND|OR)/, "").replace("XNOR", "XOR");
    const arc = (cx, r, a, b) => oval(cx, y, r, h / 2, a, b, 16);
    let body, tip = L + w;
    if (base === "AND") body = blob([[L, T], [L + w - 28, T], ...arc(L + w - 28, 28, -90, 90), [L, T + h], [L, T]], "card", { flush: true });
    else if (base === "OR" || base === "XOR") {
      const back = k.bend([L, T + h], [L + 18, y], [L, T], 12), out = [...k.bend([L, T], [L + 42, T], [L + w, y], 16), ...k.bend([L + w, y], [L + 42, T + h], [L, T + h], 16)];
      body = blob([...out, ...back, out[0]], "card", { flush: true }) + (base === "XOR" ? stroke(k.shift(back, -9, 0), { amp: 0.3 }) : "");
    } else if (base === "NOT") { body = shape([[L + 4, T + 4], [L + w - 6, y], [L + 4, T + h - 4]], "card", { flush: true }); tip = L + w - 6; } else throw new Error(`gate(): no gate "${kind}". Use AND, OR, NOT, NAND, NOR, XOR or XNOR.`);
    if (inv) { body += disc(tip + 6.5, y, 6.5, "card", { flush: true }); tip += 13; }
    const deep = base === "AND" ? L : base === "NOT" ? L + 4 : L + 6;
    return { body, out: [tip, y], a: [deep, y - 13], b: [deep, y + 13], in: [deep, y] };
  }

  // ---- memory hooks ------------------------------------------------------------------------------
  const pencil = (x, y, L = 74, deg = -45, c = "second") => { const w = 15, S2 = (p) => spin(p, deg, x, y); return desk
    ? shape(S2(box(x, y - w / 2, L - 24, w)), c, { flush: true, w: 2.6 }) + shape(S2(box(x, y - w / 2, 14, w)), "coralTint", { flush: true, w: 2.4 }) + shape(S2([[x + L - 24, y - w / 2], [x + L, y], [x + L - 24, y + w / 2]]), "paper", { flush: true, w: 2.6 }) + fill(S2([[x + L - 8, y - 2.6], [x + L, y], [x + L - 8, y + 2.6]]), "ink")
    : k.turn(deg, [x, y], rod(x + 12, y - w / 2, L - 36, w, "page"), shape(box(x, y - w / 2, 12, w), "cyanTint"), shape([[x + L - 24, y - w / 2], [x + L, y], [x + L - 24, y + w / 2]], "page"), fill([[x + L - 8, y - 2.6], [x + L, y], [x + L - 8, y + 2.6]], "ink")); };
  /** A pot of pencils, for the edge of a desk scene. */
  const pencilPot = (x, base, h = 86) => [[-10, 106, -98, "indigoTint"], [0, 122, -86, "cyanTint"], [12, 98, -76, "coralTint"]].map(([dx, L, deg, c]) => pencil(x + dx, base - h * 0.5, L, deg, desk ? c : "page")).join("")
    + (desk ? shape([[x - 37, base - h], [x + 37, base - h], [x + 29, base], [x - 29, base]], "metal") + blob(oval(x, base - h, 37, 8), "plain", { flush: true }) : rod(x - 32, base - h, 64, h, "page"));
  const book = (x, base, w, h, c = "second") => shape(box(x, base - h, w, h), c) + tick([x + 24, base - h], [x + 24, base], desk ? 2.2 : 1.1) + tick([x + w - 34, base - h], [x + w - 34, base], desk ? 2.2 : 1.1);
  const icons = {
    idea: (x, y) => { const bulb = [...oval(x, y - 8, 21, 21, 130, 410, 26), [x + 9, y + 18], [x - 9, y + 18], oval(x, y - 8, 21, 21, 130, 131, 1)[0]]; return blob(bulb, desk ? "yellow" : "cyanTint", { flush: !desk }) + [24, 30].map((d, i) => tick([x - 9 + i * 3, y + d], [x + 9 - i * 3, y + d - 1], desk ? 3 : 1.6)).join("") + stroke([[x - 7, y - 4], [x, y + 4], [x + 7, y - 4]], { w: desk ? 2.4 : 1.2, amp: 0, step: 60 }) + [[-34, -10, -28, -9], [34, -10, 28, -9], [-24, -34, -20, -29], [24, -34, 20, -29]].map((q) => tick([x + q[0], y + q[1]], [x + q[2], y + q[3]], desk ? 3 : 1.2)).join(""); },
    worked: (x, y) => pencil(x - 24, y + 24, 72, -45, "wood") + stroke([[x - 28, y + 33], [x + 26, y + 32]], { c: desk ? "teal" : "cyan", w: desk ? 4 : 3 }),
    tip: (x, y) => shape([[x - 24, y - 30], [x + 20, y - 32], [x + 24, y + 28], [x - 21, y + 31]], "card", { flush: true }) + tick([x - 13, y - 17], [x + 10, y - 18]) + tick([x - 12, y - 6], [x + 2, y - 6]) + stroke([[x - 10, y + 12], [x, y + 22], [x + 30, y - 12]], { c: desk ? "teal" : "cyan", w: desk ? 6 : 4, step: 60, amp: 0 }),
    slip: (x, y) => shape(spin(box(x - 28, y - 14, 56, 28), -28, x, y), desk ? "coralTint" : "page", { flush: true }) + shape(spin(box(x - 4, y - 14, 32, 28), -28, x, y), "cyanTint", { flush: true }) + curve([[x - 34, y + 32], [x - 18, y + 28], [x - 8, y + 33], [x + 10, y + 29], [x + 28, y + 32]], { w: thin + 0.4 }),
  };
  /** A tick or a cross beside a right or wrong version. Never rely on it alone: say "right" or "slip" too. */
  const verdict = (x, y, good) => (desk ? blob(oval(x, y, 21), good ? "green" : "coralTint", { flush: true, w: 2.6 }) : "") + (good ? stroke([[x - 11, y + 1], [x - 3, y + 9], [x + 12, y - 9]], { w: desk ? 5 : 3.4, amp: 0, step: 60 }) : stroke([[x - 9, y - 9], [x + 9, y + 9]], { w: desk ? 5 : 3.4, amp: 0.2 }) + stroke([[x + 9, y - 9], [x - 9, y + 9]], { w: desk ? 5 : 3.4, amp: 0.2 }));

  return { plot, wire, joint, comp, crate, crateOn, slope, trolley, spring, pulley, mass, hangingFrom, wall, ruler, lightGate, stand, beaker, conical, testTube, burette, cylinder, gasSyringe, bung, tube, thermometer, flame, bunsen, tripod, heat, meterBox, nucleus, chloroplast, mitochondrion, phospholipid, bilayer, atom, bond, curly, lonePair, electron, card, link, node, gate, pencil, pencilPot, book, icons, verdict, components: Object.keys(zig), materials: Object.keys(MATERIALS.desk) };
}
