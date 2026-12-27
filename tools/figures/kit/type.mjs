// Text: markup, exact measuring and outlining. Letters become paths, so no font has to be installed.
// Imported, not read from disk: a bundled server (the website's build) can't turn a file address into a path.
import desk from "./glyphs/desk.json" with { type: "json" };
import plate from "./glyphs/plate.json" with { type: "json" };

const FACES = { desk, plate };

const SCRIPT = /([\^_])(\{[^}]*\}|[−+\-\d]+|[A-Za-zα-ωΔ])/;

/** "*u*" is a variable, "^2" or "^{2−}" is raised, "_1", "_a" or "_{max}" is lowered. */
export function runs(markup) {
  const out = [];
  const push = (t, o) => t && out.push({ t, ...o });
  const scripts = (s, o) => {
    let rest = s;
    for (let m = rest.match(SCRIPT); m; m = rest.match(SCRIPT)) {
      push(rest.slice(0, m.index), o);
      push(m[2].replace(/^\{|\}$/g, ""), { ...o, italic: false, script: m[1] });
      rest = rest.slice(m.index + m[0].length);
    }
    push(rest, o);
  };
  markup.split("*").forEach((piece, i) => scripts(piece, { italic: i % 2 === 1 }));
  return out;
}

/** The words a reader sees, without the markup. */
export const plain = (markup) => runs(markup).map((r) => r.t).join("");

export const fixMarkup = (s) => String(s).replace(/(^|[\s(=^_{])-(?=[\d*])/g, "$1−").replace(/-(?=\d+\})/g, "−");

function setLine(style, markup, size, bold) {
  const glyphs = [];
  let x = 0;
  let last = "";
  let lastFace = "";
  for (const run of runs(markup)) {
    const face = FACES[style][(bold ? "b" : "") + (run.italic ? "i" : "") || "r"];
    const faceName = `${run.italic}${run.script ?? ""}`;
    const k = (size * (run.script ? 0.7 : 1)) / 1000;
    const dy = run.script === "^" ? -size * 0.36 : run.script === "_" ? size * 0.17 : 0;
    for (const ch of run.t) {
      const g = face.glyphs[ch];
      if (!g) throw new Error(`The figure font has no "${ch}" (in "${markup}"). Use words, or draw it as a shape.`);
      if (faceName === lastFace) x += (face.kern[last + ch] ?? 0) * k;
      else if (last && last !== " ") x += size * 0.03;
      glyphs.push({ d: g[1], box: g[2], x, dy, k });
      x += g[0] * k;
      last = ch;
      lastFace = faceName;
    }
  }
  return { glyphs, w: x };
}

const LINE = { desk: 1.16, plate: 1.14 };

/** Lays text out around (0,0): x is the anchor, y the first baseline. Returns glyphs, width and the box of the ink. */
export function setText(style, markup, { size, bold = false, anchor = "start" }) {
  const lines = markup.split("\n").map((l) => setLine(style, l, size, bold));
  const all = [];
  lines.forEach((l, i) => {
    const x0 = anchor === "middle" ? -l.w / 2 : anchor === "end" ? -l.w : 0;
    for (const g of l.glyphs) all.push({ ...g, x: g.x + x0, y: g.dy + i * size * LINE[style] });
  });
  const inked = all.filter((g) => g.d);
  const box = [
    Math.min(...inked.map((g) => g.x + g.box[0] * g.k)),
    Math.min(...inked.map((g) => g.y + g.box[1] * g.k)),
    Math.max(...inked.map((g) => g.x + g.box[2] * g.k)),
    Math.max(...inked.map((g) => g.y + g.box[3] * g.k)),
  ];
  return { glyphs: inked, w: Math.max(...lines.map((l) => l.w)), lines: lines.length, lh: size * LINE[style], box };
}

/** One path for a whole label. */
export function outline(style, markup, opts) {
  const n = (v) => +v.toFixed(1);
  return setText(style, markup, opts).glyphs
    .map((g) => {
      let i = 0;
      return g.d.replace(/-?\d+/g, (v) => (i++ % 2 ? `${n(+v * g.k + g.y)}` : `${n(+v * g.k + g.x)}`));
    })
    .join("");
}
