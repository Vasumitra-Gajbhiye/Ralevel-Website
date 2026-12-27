// The basic marks of both styles, under the same names. A figure gets one of these kits; parts.mjs adds the ready-made objects.
import { MATERIALS, QUANTITIES, TOKENS } from "./tokens.mjs";
import { fixMarkup, setText } from "./type.mjs";
import * as G from "./geometry.mjs";

const { f, box, oval, spin, lerp, dist, smooth, bend, bounds } = G;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/\n/g, "&#10;");
const flat = (x) => (Array.isArray(x) ? x.flat(Infinity).filter((v) => typeof v === "string").join("") : (x ?? ""));
const closed = (pts) => dist(pts[0], pts.at(-1)) < 1;
const dPath = (pts, dx = 0, dy = 0) => "M" + pts.map(([x, y]) => `${f(x + dx)} ${f(y + dy)}`).join("L");

export function makeDraw(style, seedText, SIZE) {
  const desk = style === "desk";
  let seed = [...seedText].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let ids = 0;
  const newId = () => `${seedText}-${++ids}`;

  const colour = (c) => {
    if (c === "none" || c == null) return "none";
    const token = MATERIALS[style][c] ?? c;
    if (token !== "none" && !(token in TOKENS[style].light)) {
      const have = [...Object.keys(TOKENS[style].light), ...Object.keys(MATERIALS[style])].join(", ");
      throw new Error(`"${c}" is not a ${style} colour. Use one of: ${have}.`);
    }
    return token === "none" ? "none" : `var(--${token})`;
  };
  const role = (r) => (r ? ` role="${r}"` : "");
  const strokeAttrs = (c, w, dash) => `stroke="${colour(c)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash === true ? (desk ? "7 8" : "7 5") : dash}"` : ""}`;

  // ---- lines -------------------------------------------------------------------------------------
  function wobble(pts, amp, step) {
    const out = [pts[0]];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], L = dist(a, b);
      let t = step - carry;
      while (t < L) {
        const p = lerp(a, b, t / L);
        out.push([p[0] + (rnd() - 0.5) * 2 * amp, p[1] + (rnd() - 0.5) * 2 * amp]);
        t += step;
      }
      carry = L - (t - step);
    }
    out.push(pts.at(-1));
    return out;
  }
  function softPath(p, joined = false) {
    if (p.length < 3) return joined ? "L" + p.slice(1).map((q) => q.map(f).join(" ")).join("L") : dPath(p);
    let d = joined ? "" : `M${p[0].map(f).join(" ")}`;
    for (let i = 1; i < p.length - 1; i++) {
      const q = p[i], r = p[i + 1], e = i === p.length - 2 ? r : lerp(q, r, 0.5);
      d += `Q${q.map(f).join(" ")} ${e.map(f).join(" ")}`;
    }
    return d;
  }
  /** Splits a line where it turns sharply, so corners stay corners and only the runs between them wobble. */
  function runsOf(pts) {
    const out = [[pts[0]]];
    for (let i = 1; i < pts.length; i++) {
      out.at(-1).push(pts[i]);
      if (i === pts.length - 1) break;
      const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], d = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
      if (Math.min(d, 2 * Math.PI - d) > 0.36) out.push([b]);
    }
    return out;
  }
  const W = desk ? 3 : 1.6;
  const stroke = (pts, { c = "ink", w = W, dash, amp = 0.9, step = 22, as } = {}) =>
    `<path d="${desk ? runsOf(pts).map((r, i) => softPath(wobble(r, amp, step), i > 0)).join("") : dPath(pts)}" fill="none" ${strokeAttrs(c, w, dash)}${role(as)}/>`;

  /** Straight lines through the points. */
  const line = (pts, o = {}) => stroke(pts, o);
  /** A smooth line. Few points are joined with a spline; many are drawn as they are. */
  const curve = (pts, o = {}) => stroke(pts.length > 14 ? pts : smooth(pts, 12), { amp: 0.4, step: 15, ...o });
  /** A thin dashed construction line: heights, projections, "same level as". */
  const guide = (a, b, o = {}) => stroke([a, b], { c: "soft", w: desk ? 2 : 1.2, dash: true, amp: 0.4, as: "guide", ...o });

  // ---- shapes ------------------------------------------------------------------------------------
  const fill = (pts, c, { dx = 0, dy = 0, o, as } = {}) => (colour(c) === "none" ? "" : `<path d="${dPath(pts, dx, dy)}Z" fill="${colour(c)}"${o ? ` opacity="${o}"` : ""}${role(as)}/>`);
  const off = (o, k) => (o.flush || !desk ? { dx: 0, dy: 0 } : { dx: k, dy: k });
  function hatch(pts, { gap = desk ? 11 : 6, angle = 45, c = "ink", w = desk ? 6 : 1 } = {}) {
    const [x0, y0, x1, y1] = bounds(pts), k = newId(), r = Math.hypot(x1 - x0, y1 - y0) / 2 + 4, m = [(x0 + x1) / 2, (y0 + y1) / 2];
    let d = "";
    for (let i = -r; i <= r; i += gap) d += dPath(spin([[m[0] - r, m[1] + i], [m[0] + r, m[1] + i]], angle, ...m));
    return `<clipPath id="${k}"><path d="${dPath(pts)}Z"/></clipPath><g clip-path="url(#${k})"><path d="${d}" fill="none" ${strokeAttrs(c, w)} role="shade"/></g>`;
  }
  function scribble(pts, { gap = 12, c = "cyanTint", w = 8 } = {}) {
    const [x0, y0, x1, y1] = bounds(pts), k = newId(), h = y1 - y0, z = [];
    let up = false;
    for (let x = x0 - h * 0.6; x < x1 + 8; x += gap) { z.push(up ? [x + h * 0.6 + rnd() * 5, y0 - 4] : [x + rnd() * 5, y1 + 4]); up = !up; }
    return `<clipPath id="${k}"><path d="${dPath(pts)}Z"/></clipPath><g clip-path="url(#${k})"><path d="${dPath(z)}" fill="none" ${strokeAttrs(c, w)} role="shade"/></g>`;
  }
  /** Printed dots inside an outline (Two-ink plate). `size(x, y)` can grow the dots across the shape. */
  function dots(pts, { c = "cyan", gap = 7, size = 2.2, inset = 3 } = {}) {
    const [x0, y0, x1, y1] = bounds(pts), n = Math.min(1, inset / 40);
    let d = "";
    for (let j = 0; j * gap * 0.866 < y1 - y0; j++)
      for (let i = 0; i * gap < x1 - x0; i++) {
        const x = x0 + i * gap + (j % 2 ? gap / 2 : 0), y = y0 + j * gap * 0.866, r = typeof size === "function" ? size(x, y) : size;
        const ok = r > 0.3 && [[0, 0], [inset, 0], [-inset, 0], [0, inset], [0, -inset]].every(([a, b]) => G.inside([x + a, y + b], pts));
        if (ok && n) d += `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
      }
    return d && `<path d="${d}" fill="${colour(c)}" role="shade"/>`;
  }
  /** Shades an area that means something (the area under a line, a surplus). First and second areas look different. */
  const shade = (pts, { c, second = false } = {}) =>
    desk ? scribble(pts, { c: c ?? (second ? "indigoMid" : "indigoTint"), gap: second ? 10 : 13, w: second ? 7 : 9 })
      : second ? dots(pts, { c: c ?? "cyan" })
        : fill(pts, "wash") + hatch(pts, { gap: 9, angle: -45, c: c ?? "cyan", w: 1.3 });

  function edges(pts, o) {
    if (!desk) return `<path d="${dPath(pts)}Z" fill="none" ${strokeAttrs(o.c ?? "ink", o.w ?? W)}/>`;
    return pts.map((p, i) => {
      const q = pts[(i + 1) % pts.length], L = dist(p, q) || 1, e = Math.min(1.8, L / 9), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      return stroke([[p[0] - u[0] * e, p[1] - u[1] * e], [q[0] + u[0] * e, q[1] + u[1] * e]], o);
    }).join("");
  }
  /** Big outlines get longer steps, so they look drawn rather than faceted. */
  const gentle = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return Math.max(6, Math.min(20, L / 34)); };
  /** A cornered shape with an outline. `flush: true` keeps the colour exactly inside the outline. */
  const shape = (pts, c = "plain", o = {}) => fill(pts, c, off(o, 4)) + (o.bare ? "" : edges(pts, o));
  /** A curved closed shape. Give an outline with many points (oval, roundBox) or a few points to round off. */
  const blob = (pts, c = "plain", o = {}) => {
    const p = pts.length > 14 ? pts : smooth(pts, 10, true), end = closed(p) ? p.slice(1, desk ? 6 : 2) : [];
    return fill(p, c, off(o, 3)) + (o.bare ? "" : stroke(desk ? [...p, ...end] : [...p, p[0]], { step: gentle(p), amp: 0.35, ...o }));
  };
  const disc = (x, y, r, c = "plain", o = {}) => (o.bare || r < 6 ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${colour(c)}"${r < 6 && !o.bare && c !== "ink" && c !== "dark" ? ` ${strokeAttrs(o.c ?? "ink", W * 0.8)}` : ""}/>` : blob(oval(x, y, r), c, o));

  /** A circle that says "look here": coral on Desk ink, cyan on Two-ink plate. */
  const ring = (x, y, r = 30, { c = desk ? "coral" : "cyan" } = {}) => blob(oval(x, y, r), "none", { c, w: desk ? 4 : 3 });

  /** A rod, tube or cylinder. Two-ink plate shades it with engraved lines. */
  const rod = (x, y, w, h, c = "metal", o = {}) => {
    if (desk) return shape(box(x, y, w, h), c, o);
    const lying = w > h, body = `<path d="${dPath(box(x, y, w, h))}Z" fill="${colour(c)}" ${strokeAttrs("ink", o.w ?? 1.6)}/>`;
    return body + [0.14, 0.62, 0.73, 0.82, 0.89, 0.95].map((k) => stroke(lying ? [[x + 1, y + h * k], [x + w - 1, y + h * k]] : [[x + w * k, y + 1], [x + w * k, y + h - 1]], { w: 0.9 })).join("");
  };
  /** A solid block. Two-ink plate shows its top and side. */
  const block = (x, y, w, h, c = "plain", { depth = Math.min(22, h * 0.45), ...o } = {}) => {
    if (desk) return shape(box(x, y, w, h), c, o);
    const d = depth, top = [[x, y], [x + d, y - d * 0.6], [x + w + d, y - d * 0.6], [x + w, y]], side = [[x + w, y], [x + w + d, y - d * 0.6], [x + w + d, y + h - d * 0.6], [x + w, y + h]];
    return shape(box(x, y, w, h), c) + (d < 3 ? "" : shape(top, c) + fill(side, "page") + hatch(side, { gap: 4, angle: -31 }) + edges(side, {}));
  };
  /** A ball or bead. `ghost` draws an earlier or later position. */
  const ball = (x, y, r = 14, c = "metal", { ghost = false } = {}) => {
    let body;
    if (desk) body = blob(oval(x, y, r), c, { flush: true, w: 2.6 }) + stroke(oval(x, y, r * 0.6, r * 0.6, 190, 260, 8), { c: "paper", w: Math.max(2, r / 6), amp: 0 });
    else {
      const k = newId();
      let arcs = "";
      for (let i = 0; i < (r > 30 ? 14 : 7); i++) arcs += `<circle cx="${f(x - r * 0.55)}" cy="${f(y - r * 0.55)}" r="${f(r * (1.02 + i * (r > 30 ? 0.065 : 0.13)))}" fill="none" ${strokeAttrs("ink", f(Math.min(1.5, Math.max(0.8, r / 17))))}/>`;
      body = `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${colour("page")}"/><clipPath id="${k}"><circle cx="${f(x)}" cy="${f(y)}" r="${r}"/></clipPath><g clip-path="url(#${k})">${arcs}</g><circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="none" ${strokeAttrs("ink", 1.6)}/>`;
    }
    return ghost ? fade(0.45, body) : body;
  };
  /** The surface everything stands on. */
  const ground = (x0, x1, y, { to } = {}) => (desk
    ? (to ? fill(box(x0, y + 2, x1 - x0, to - y), "desk", { as: "ground" }) : "") + stroke([[x0, y], [x1, y]], { amp: 0.8, as: "ground" })
    : stroke([[x0, y], [x1, y]], { w: 2, as: "ground" }) + hatch(box(x0, y, x1 - x0, 11), { gap: 7, angle: -45 }));

  // ---- words -------------------------------------------------------------------------------------
  /** Text. x, y is the left (or middle, or right) end of the first baseline. */
  function text(x, y, s, { size = SIZE.size, c = "ink", at = "start", bold = false, halo = false, turn = 0, as } = {}) {
    const m = fixMarkup(s);
    return `<label x="${f(x)}" y="${f(y)}" size="${size}" fill="${colour(c)}" at="${at}" bold="${bold ? 1 : 0}" halo="${halo ? 1 : 0}" turn="${turn}"${role(as)} s="${esc(m)}"/>`;
  }
  const measure = (s, { size = SIZE.size, bold = false } = {}) => {
    const t = setText(style, fixMarkup(s), { size, bold });
    return { w: t.w, lines: t.lines, h: t.lines * t.lh, lh: t.lh };
  };
  const tagBox = (cx, cy, s, size) => {
    const m = measure(s, { size, bold: desk }), h = desk ? m.h + 13 : m.h + 4, w = Math.max(m.w + (desk ? 26 : 12), desk && m.lines === 1 ? h * 1.25 : 0);
    return { x: cx - w / 2, y: cy - h / 2, w, h, m };
  };
  /** A label centred on a point: a strip of torn tape on Desk ink, plain type on Two-ink plate. */
  function tag(cx, cy, s, { c = desk ? "sky" : "page", size = SIZE.tag, tilt, ink, bold = desk, as = "tag" } = {}) {
    const b = tagBox(cx, cy, s, size), first = cy - ((b.m.lines - 1) * b.m.lh) / 2 + size * 0.34;
    const words = text(cx, first, s, { size, at: "middle", bold, c: ink ?? "ink" });
    if (!desk) return `<path d="${dPath(box(b.x, b.y, b.w, b.h))}Z" fill="${colour(c)}" role="${as}"/>${words}`;
    const turn = tilt ?? (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 1.1), n = Math.max(3, Math.round(b.h / 9)), e = [];
    for (let i = 0; i <= n; i++) e.push([b.x + b.w + (i % 2 ? -5 : 0), b.y + (b.h * i) / n]);
    for (let i = n; i >= 0; i--) e.push([b.x + (i % 2 ? 5 : 0), b.y + (b.h * i) / n]);
    return `<g transform="rotate(${f(turn)} ${f(cx)} ${f(cy)})"><path d="${dPath(e)}Z" fill="${colour(c)}" role="${as}"/>${words}</g>`;
  }
  /**
   * A label with a pointer to the thing it names. The pointer starts at the label's nearest side by itself.
   * `to` is a point, or a list of points when one label names several things. dot: false leaves out the end dot.
   */
  function name(cx, cy, s, to, { c, size = SIZE.tag, from, curl = 0.12, ink, bold, dot = true } = {}) {
    const b = tagBox(cx, cy, s, size), gap = desk ? 5 : 2;
    const pointer = (end) => {
      const dx = end[0] - cx, dy = end[1] - cy;
      const side = from ?? (Math.abs(dx) > b.w / 2 + 8 ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top");
      const a = { right: [b.x + b.w + gap, cy], left: [b.x - gap, cy], top: [cx, b.y - gap], bottom: [cx, b.y + b.h + gap] }[side];
      if (!a) throw new Error(`name(): "from" must be right, left, top or bottom, not "${side}".`);
      const mid = lerp(a, end, 0.5), via = [mid[0] - (end[1] - a[1]) * curl, mid[1] + (end[0] - a[0]) * curl];
      return (desk ? stroke(bend(a, via, end), { w: 2.2, amp: 0.3, as: "lead" }) : stroke([a, end], { w: 1.1, as: "lead" }))
        + (dot ? `<circle cx="${f(end[0])}" cy="${f(end[1])}" r="${desk ? 4 : 2.8}" fill="${colour("ink")}" role="leadDot"/>` : "");
    };
    return (Array.isArray(to[0]) ? to : [to]).map(pointer).join("") + tag(cx, cy, s, { c, size, ink, bold: bold ?? desk });
  }

  // ---- arrows ------------------------------------------------------------------------------------
  const quantity = (q) => {
    if (!QUANTITIES[q]) throw new Error(`arrow(): "${q}" is not a quantity. Use one of: ${Object.keys(QUANTITIES).join(", ")}.`);
    return QUANTITIES[q];
  };
  const labelInk = (q, focus) => (desk ? { indigo: "indigoText", cyan: "cyanText", coral: "coralText", ink: "ink" }[quantity(q).c] : focus ? "cyanText" : "ink");
  /**
   * An arrow for a quantity. The quantity sets the colour and the shape, so they can't disagree.
   * weight: "main" | "part" (a component or a second arrow). focus: cyan on Two-ink plate.
   * label sits at the "tip", "mid" or "tail"; side 1 is to the right of the arrow's direction, -1 to the left.
   */
  function arrow(a, b, q = "plain", { weight = "main", focus = false, label, at = "tip", side = 1, away = 0, size = SIZE.big, ink } = {}) {
    const { c: hue, heads, dot } = quantity(q), L = dist(a, b), c = desk ? hue : focus ? "cyan" : "ink";
    const w = desk ? (weight === "main" ? 6 : 4.2) : (weight === "main" ? 3 : 2) + (focus ? 0.6 : 0);
    const H = desk ? 19 : 10 + w * 3.4, HW = desk ? 10 : 2.4 + w * 1.35, step = desk ? 17 : H * 0.92;
    if (L < H * (heads === 2 ? 2.2 : 1.3)) throw new Error(`arrow(): ${q} arrow from ${a.map(f)} to ${b.map(f)} is only ${f(L)} long; the head needs at least ${Math.ceil(H * (heads === 2 ? 2.2 : 1.3))}. Change the scale so it can be read.`);
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]];
    const p = (d, k = 0) => [b[0] - u[0] * d + n[0] * k, b[1] - u[1] * d + n[1] * k].map(f).join(" ");
    const head = (d) => (desk
      ? `<path d="M${p(d)}L${p(d + H, HW)}Q${p(d + H * 0.72)} ${p(d + H, -HW)}Z" fill="${colour(c)}" stroke="${colour(c)}" stroke-width="2.5" stroke-linejoin="round"/>`
      : `<path d="M${p(d)}L${p(d + H, HW)}L${p(d + H * 0.78)}L${p(d + H, -HW)}Z" fill="${colour(c)}"/>`);
    const stop = heads === 2 ? step + H * 0.6 : H * 0.7;
    let out = stroke([a, [b[0] - u[0] * stop, b[1] - u[1] * stop]], { c, w, amp: 0.7 }) + head(0) + (heads === 2 ? head(step) : "");
    if (dot) out += desk ? `<circle cx="${f(a[0])}" cy="${f(a[1])}" r="7.5" fill="${colour(c)}"/>` : `<circle cx="${f(a[0])}" cy="${f(a[1])}" r="${f(5 + w * 0.4)}" fill="${colour("page")}" ${strokeAttrs(c, w)}/>`;
    if (label) out += arrowLabel(a, b, u, label, { at, side, away, size, c: ink ?? labelInk(q, focus) });
    return out;
  }
  function arrowLabel(a, b, u, s, { at, side, away, size, c }) {
    const m = measure(s, { size, bold: true }), hw = m.w / 2, hh = size * 0.36, n = [-u[1] * side, u[0] * side];
    // The label's box is pushed off the arrow until it clears it, whatever the direction.
    if (at === "tip" || at === "tail") {
      const v = at === "tip" ? u : [-u[0], -u[1]], end = at === "tip" ? b : a, r = Math.abs(v[0]) * hw + Math.abs(v[1]) * hh + 9 + away;
      return text(end[0] + v[0] * r, end[1] + v[1] * r + size * 0.33, s, { size, bold: true, at: "middle", c });
    }
    const k = 0.5, r = Math.abs(n[0]) * hw + Math.abs(n[1]) * hh + (desk ? 16 : 11) + away, q = lerp(a, b, k);
    return text(q[0] + n[0] * r, q[1] + n[1] * r + size * 0.33, s, { size, bold: true, at: "middle", c });
  }
  /** A length marked between two ends, with its label on the line. */
  function dim(a, b, s, { c = "ink", ink, size = SIZE.tag, side = 0, away = 0 } = {}) {
    const L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], t = desk ? 9 : 8, h = desk ? 11 : 13, w = desk ? 3 : 1.4;
    const at = (p, d, k) => [p[0] + u[0] * d + n[0] * k, p[1] + u[1] * d + n[1] * k];
    const ends = [[a, 1], [b, -1]].map(([p, s2]) => stroke([at(p, 0, -t), at(p, 0, t)], { c, w, amp: 0 }) + (desk
      ? stroke([at(p, s2 * h, -h * 0.6), p, at(p, s2 * h, h * 0.6)], { c, w, amp: 0, step: 60 })
      : `<path d="${dPath([p, at(p, s2 * h, 4.2), at(p, s2 * h * 0.75, 0), at(p, s2 * h, -4.2)])}Z" fill="${colour(c)}"/>`)).join("");
    if (!s) return stroke([a, b], { c, w, amp: 0.5 }) + ends;
    const m = lerp(a, b, 0.5), sz = tagBox(0, 0, s, size), r = side ? Math.abs(n[0]) * sz.w / 2 + Math.abs(n[1]) * sz.h / 2 + 8 + away : 0;
    const tint = desk ? { ink: "sky", indigo: "indigoTint", cyan: "cyanTint", coral: "coralTint" }[c] ?? "sky" : "page";
    return stroke([a, b], { c, w, amp: 0.5 }) + ends + tag(m[0] + n[0] * r * (side || 1), m[1] + n[1] * r * (side || 1), s, { c: tint, size, ink: ink ?? (desk ? "ink" : c === "cyan" ? "cyanText" : "ink"), as: side ? "tag" : "onLine" });
  }
  /**
   * An angle at p, from one direction to another (degrees, 0 = right, 90 = up), with its label in the middle of the gap.
   * The label moves out until it fits between the two lines, and the arc follows it. `away` pushes it further, `put` places it by hand.
   */
  function angle(p, from, to, s, { r, away = 0, c = "ink", size = SIZE.size, put } = {}) {
    const half = (Math.abs(to - from) * Math.PI) / 360, square = Math.abs(to - from) === 90;
    const m = s ? measure(s, { size, bold: true }) : { w: 0 }, need = Math.max(m.w / 2, size * 0.4) + (desk ? 9 : 7);
    const d = Math.min(150, Math.max((square ? 18 : r ?? 44) + need * 0.95, half < Math.PI / 2 ? need / Math.sin(half) : 0)) + away, R = r ?? Math.max(44, d - away - need * 0.95);
    const at = put ?? G.polar(p, d, (from + to) / 2), label = s ? text(at[0], at[1] + size * 0.34, s, { at: "middle", bold: true, size, c: { cyan: "cyanText", indigo: "indigoText", coral: "coralText" }[c] }) : "";
    if (square) { const [q1, q2] = [G.polar(p, 18, from), G.polar(p, 18, to)]; return stroke([q1, [q1[0] + q2[0] - p[0], q1[1] + q2[1] - p[1]], q2], { w: desk ? 2.2 : 1.3, amp: 0, step: 90 }) + label; }
    return stroke(Array.from({ length: 21 }, (_, i) => G.polar(p, R, from + ((to - from) * i) / 20)), { c, w: desk ? 2.2 : 1.3, amp: 0.2, step: 8 }) + label;
  }
  /** A ray of light: a straight line with its arrowhead part of the way along. weight "part" is a weaker ray. */
  function ray(a, b, { weight = "main", focus = false, head = 0.55 } = {}) {
    const c = desk ? "cyan" : focus ? "cyan" : "ink", w = desk ? (weight === "main" ? 6 : 3.4) : weight === "main" ? 2.4 : 1.3;
    const L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], H = desk ? (weight === "main" ? 21 : 17) : 15, V = desk ? (weight === "main" ? 11 : 9) : 5.5, tip = lerp(a, b, Math.min(1, head + H / 2 / L));
    const at = (d, k) => [tip[0] - u[0] * d - u[1] * k, tip[1] - u[1] * d + u[0] * k];
    return stroke([a, b], { c, w, amp: 0.4 }) + fill([tip, at(H, V), at(H * 0.72, 0), at(H, -V)], c);
  }

  // ---- arranging ---------------------------------------------------------------------------------
  function fade(o, ...content) { return `<g opacity="${o}">${flat(content)}</g>`; }
  const turn = (deg, [cx, cy], ...content) => `<g transform="rotate(${f(deg)} ${f(cx)} ${f(cy)})">${flat(content)}</g>`;
  const move = (dx, dy, ...content) => `<g transform="translate(${f(dx)} ${f(dy)})">${flat(content)}</g>`;
  const clip = (pts, ...content) => { const k = newId(); return `<clipPath id="${k}"><path d="${dPath(pts)}Z"/></clipPath><g clip-path="url(#${k})">${flat(content)}</g>`; };
  /** Paints the page colour over what is behind, to make room for a label or a part. */
  const mask = (cx, cy, w, h = 32) => fill(box(cx - w / 2, cy - h / 2, w, h), "page", { as: "mask" });
  const squares = (x, y, w, h, s = 32) => {
    let d = "";
    for (let i = 0; i <= w / s + 0.01; i++) d += `M${f(x + i * s)} ${f(y)}v${f(h)}`;
    for (let j = 0; j <= h / s + 0.01; j++) d += `M${f(x)} ${f(y + j * s)}h${f(w)}`;
    return `<path d="${d}" fill="none" stroke="${colour(desk ? "grid" : "hair")}" stroke-width="${desk ? 1.5 : 0.8}" role="grid"/>`;
  };

  return { style, desk, ...G, rnd, flat, colour, stroke, line, curve, guide, fill, shape, blob, disc, ring, rod, block, ball, ground, hatch, dots, shade, text, measure, tag, name, arrow, ray, dim, angle, fade, turn, move, clip, mask, squares, labelInk, SIZE };
}
