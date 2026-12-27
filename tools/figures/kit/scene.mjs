// Reads a figure's drawing back into plain geometry, in drawing order, so the checker can measure what a reader would see.
import { setText } from "./type.mjs";
import { inside } from "./geometry.mjs";

const unesc = (s) => s.replace(/&#10;/g, "\n").replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

export function parse(markup) {
  const root = { tag: "root", a: {}, kids: [] }, stack = [root], re = /<(\/?)([A-Za-z]+)([^>]*?)(\/?)>/g;
  for (let m = re.exec(markup); m; m = re.exec(markup)) {
    if (m[1]) { if (stack.length < 2 || stack.at(-1).tag !== m[2]) throw new Error(`</${m[2]}> closes nothing.`); stack.pop(); continue; }
    const node = { tag: m[2], a: Object.fromEntries([...m[3].matchAll(/([\w-]+)="([^"]*)"/g)].map((q) => [q[1], q[2]])), kids: [] };
    stack.at(-1).kids.push(node);
    if (!m[4]) stack.push(node);
  }
  if (stack.length > 1) throw new Error(`<${stack.at(-1).tag}> is never closed.`);
  return root;
}

const I = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const apply = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export const invert = (m) => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
const turnM = (deg, x = 0, y = 0) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return mul([1, 0, 0, 1, x, y], mul([c, s, -s, c, 0, 0], [1, 0, 0, 1, -x, -y])); };
function matrix(t) {
  let m = I;
  for (const [, fn, args] of (t ?? "").matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = args.split(/[\s,]+/).map(Number);
    if (fn === "translate") m = mul(m, [1, 0, 0, 1, v[0], v[1] ?? 0]);
    else if (fn === "rotate") m = mul(m, turnM(...v));
    else if (fn === "scale") m = mul(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else throw new Error(`transform ${fn}() isn't supported. Use move() or turn().`);
  }
  return m;
}

/** Path data to point lists. */
export function flatten(d) {
  const t = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [], out = [];
  let i = 0, c = "", p = [0, 0], start = [0, 0], cur = null;
  const n = () => +t[i++], to = (q) => { cur.push(q); p = q; };
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) c = t[i++];
    const rel = c === c.toLowerCase(), o = rel ? p : [0, 0], C = c.toUpperCase();
    if (C === "M") { cur = []; out.push(cur); const q = [n() + o[0], n() + o[1]]; start = q; to(q); c = rel ? "l" : "L"; }
    else if (C === "L") to([n() + o[0], n() + o[1]]);
    else if (C === "H") to([n() + o[0], p[1]]);
    else if (C === "V") to([p[0], n() + (rel ? p[1] : 0)]);
    else if (C === "Q") { const a = p, b = [n() + o[0], n() + o[1]], e = [n() + o[0], n() + o[1]]; for (let k = 1; k <= 6; k++) { const s = k / 6, u = 1 - s; to([u * u * a[0] + 2 * u * s * b[0] + s * s * e[0], u * u * a[1] + 2 * u * s * b[1] + s * s * e[1]]); } }
    else if (C === "C") { const a = p, b = [n() + o[0], n() + o[1]], g = [n() + o[0], n() + o[1]], e = [n() + o[0], n() + o[1]]; for (let k = 1; k <= 8; k++) { const s = k / 8, u = 1 - s; to([0, 1].map((q) => u ** 3 * a[q] + 3 * u * u * s * b[q] + 3 * u * s * s * g[q] + s ** 3 * e[q])); } }
    else if (C === "A") { const r = n(); n(); n(); n(); const sweep = n(), e = [n() + o[0], n() + o[1]], a = p, m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], s = Math.atan2(a[1] - m[1], a[0] - m[0]); for (let k = 1; k <= 4; k++) { const q = s + ((sweep ? 1 : -1) * Math.PI * k) / 4; to([m[0] + r * Math.cos(q), m[1] + r * Math.sin(q)]); } }
    else if (C === "Z") { if (cur) cur.push(start); p = start; }
    else throw new Error(`Path command ${c} isn't supported here.`);
  }
  return out;
}

const shapeOf = ({ tag, a }) => {
  const n = (k) => +(a[k] ?? 0);
  if (tag === "path") return flatten(a.d);
  if (tag === "circle") return [Array.from({ length: 25 }, (_, i) => { const q = (i * Math.PI) / 12; return [n("cx") + n("r") * Math.cos(q), n("cy") + n("r") * Math.sin(q)]; })];
  return null;
};

/** Everything drawn, back to front: { kind: "fill" | "stroke" | "label", … } in page coordinates. */
export function scene(source, style) {
  const items = [], problems = [], clips = {};
  const walk = (node, m, clip, o, as) => {
    for (const kid of node.kids) {
      const { tag, a } = kid, mm = a.transform ? mul(m, matrix(a.transform)) : m;
      const oo = o * +(a.opacity ?? 1);
      if (tag === "clipPath") { clips[a.id] = kid.kids.flatMap((c) => shapeOf(c) ?? []).map((s) => s.map((p) => apply(mm, p))); continue; }
      const cc = a["clip-path"] ? [...clip, clips[a["clip-path"].match(/#([^)]+)/)?.[1]] ?? []] : clip;
      if (tag === "g") { walk(kid, mm, cc, oo, a.role ?? as); continue; }
      if (tag === "label") {
        const size = +a.size, t = setText(style, unesc(a.s), { size, bold: a.bold === "1", anchor: a.at });
        const lm = mul(mm, mul([1, 0, 0, 1, +a.x, +a.y], turnM(+a.turn)));
        items.push({ kind: "label", s: unesc(a.s), size, color: token(a.fill), box: t.box, m: lm, halo: a.halo === "1", as: a.role, corners: [[t.box[0], t.box[1]], [t.box[2], t.box[1]], [t.box[2], t.box[3]], [t.box[0], t.box[3]]].map((p) => apply(lm, p)) });
        continue;
      }
      const lists = shapeOf(kid)?.map((s) => s.map((p) => apply(mm, p)));
      if (!lists) { problems.push(`<${tag}> isn't part of the kit. Draw with the kit's functions instead of raw SVG.`); continue; }
      for (const k of ["fill", "stroke"]) if (a[k] && a[k] !== "none" && !/^var\(--\w+\)$/.test(a[k])) problems.push(`The colour ${a[k]} was written by hand. Use a colour name from the kit.`);
      const role = a.role ?? as;
      if (a.fill && a.fill !== "none") items.push({ kind: "fill", lists, color: token(a.fill), o: oo, clip: cc, as: role });
      if (a.stroke && a.stroke !== "none") items.push({ kind: "stroke", lists, color: token(a.stroke), w: +(a["stroke-width"] ?? 1), dash: !!a["stroke-dasharray"], o: oo, clip: cc, as: role });
    }
  };
  walk(parse(source), I, [], 1);
  return { items, problems };
}
const token = (v) => v?.match(/^var\(--(\w+)\)$/)?.[1] ?? v;

/** Non-zero winding, the rule SVG fills use. */
export function covers(lists, p) {
  let w = 0;
  for (const s of lists)
    for (let i = 0, j = s.length - 1; i < s.length; j = i++) {
      const [a, b] = [s[j], s[i]], side = (b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1]);
      if (a[1] <= p[1]) { if (b[1] > p[1] && side > 0) w++; } else if (b[1] <= p[1] && side < 0) w--;
    }
  return w !== 0;
}
export const shows = (item, p) => item.clip.every((c) => c.some((s) => inside(p, s)));
