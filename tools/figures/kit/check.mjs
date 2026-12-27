// The rules a machine can judge. Every message says what is wrong, where, and what to do about it.
import { MEANING, TOKENS, USES } from "./tokens.mjs";
import { covers, invert, apply, scene, shows } from "./scene.mjs";
import { plain, runs } from "./type.mjs";
import { bounds, dist } from "./geometry.mjs";

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const FAINT = new Set(["grid", "hair", "paper", "page"]);
const at = (p) => `(${Math.round(p[0])}, ${Math.round(p[1])})`;
const family = (t) => t?.replace(/(Tint|Mid|Text)$/, "");
const norm = (s) => s.toLowerCase().replace(/−/g, "-").replace(/\s+/g, " ").trim();
const numbersIn = (s) => (s.replace(/−/g, "-").match(/-?\d+(?:\.\d+)?/g) ?? []);

/** Where a segment crosses a box, or null. */
function crossing(a, b, [x0, y0, x1, y1]) {
  let t0 = 0, t1 = 1;
  const d = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-d[0], a[0] - x0], [d[0], x1 - a[0]], [-d[1], a[1] - y0], [d[1], y1 - a[1]]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  return [0.02, 0.5, 0.98].map((k) => { const t = t0 + (t1 - t0) * k; return [a[0] + d[0] * t, a[1] + d[1] * t]; });
}

export function check(fig, { final, kb } = {}) {
  const errors = [], notes = [], use = USES[fig.use], [W, H] = fig.size, sheet = fig.use === "sheet";
  const bad = (rule, msg) => errors.push(`${rule}: ${msg.replace(/\n/g, " ")}`);

  // ---- the brief -----------------------------------------------------------------------------------
  const todo = JSON.stringify([fig.point, fig.title, fig.desc, fig.colours, fig.numbers, fig.focus, fig.subject]).match(/TODO[^"]*/);
  if (todo) bad("brief", `still has "${todo[0]}".`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fig.id ?? "")) bad("brief", "id must be lower-case words joined by hyphens.");
  const wordCount = (s) => (s ?? "").trim().split(/\s+/).filter(Boolean).length;
  if (!sheet) {
    if (!wordCount(fig.point) || wordCount(fig.point) > 25) bad("brief", `point must be one sentence of 25 words or fewer: the one thing this figure shows (now ${wordCount(fig.point)}).`);
    if (!wordCount(fig.title) || wordCount(fig.title) > 12) bad("brief", "title must be 1 to 12 words.");
    if (!fig.desc || fig.desc.length < 40 || fig.desc.length > 420) bad("brief", `desc must say what is drawn, in 40 to 420 characters (now ${fig.desc?.length ?? 0}). It is what a blind student gets.`);
    if (/^(an? )?(image|picture|diagram|figure|graphic) (of|showing)/i.test(fig.desc ?? "")) bad("brief", 'desc should start with the thing itself, not "diagram of".');
    if (!fig.subject) bad("brief", 'subject is missing, for example "Physics 9702".');
  }
  if (use.width && W !== use.width) bad("canvas", `must be ${use.width} wide (now ${W}).`);
  if (H < use.height[0] || H > use.height[1]) bad("canvas", `must be ${use.height.join(" to ")} high (now ${H}).`);

  let made;
  try { made = scene(fig.source(), fig.style); } catch (e) { const [, missing] = e.message.match(/^(\w+) is not defined/) ?? []; return { errors: [...errors, `drawing: ${e.message}${missing ? `. If it is one of the parts in guide/parts.md, add it to the list in "draw: ({ … })".` : ""}`], notes, labels: [] }; }
  const { items } = made;
  [...new Set(made.problems)].forEach((p) => bad("raw svg", p));
  const labels = items.map((l, i) => ({ ...l, z: i })).filter((l) => l.kind === "label");
  if (sheet) return { errors, notes, labels };

  // ---- words ---------------------------------------------------------------------------------------
  const own = labels.filter((l) => !["tick", "symbol", "card"].includes(l.as));
  if (own.length > use.maxLabels) bad("labels", `${own.length} labels; a ${fig.use} figure holds at most ${use.maxLabels}. Cut the ones the point doesn't need, or split it into two figures.`);
  for (const l of labels) {
    const words = plain(l.s).replace(/\n/g, " "), where = `"${words}" at ${at(l.corners[0])}`;
    if (l.size < use.minText) bad("text size", `${where} is size ${l.size}; the smallest allowed for ${fig.use} is ${use.minText}.`);
    const limit = l.as === "card" ? 12 : 5;
    if (wordCount(words) > limit) bad("words", `${where} has ${wordCount(words)} words; at most ${limit}. Put the sentence in the caption under the figure.`);
    if (/\b[A-Z]{5,}\b/.test(words)) bad("words", `${where} is in capitals. Write it in lower case.`);
    if (/\w\s?\/\s?(s|s\^?2|cm|kg|mol|dm)\b(?!\S)/.test(words) && /(\d|^)\s?(m|km|cm|g|kg|mol|rad)\s?\/\s?(s|kg|m|cm|mol|dm)/.test(words)) bad("units", `${where}: write units with powers, "m s^−1", not "m/s".`);
    if (l.color === "soft" && l.size < 24 && fig.style === "desk") bad("contrast", `${where} uses soft for words. Soft is for guides only; use ink.`);
  }
  // Numbers must be declared, so none is made up.
  const said = new Set(numbersIn(Object.keys(fig.numbers ?? {}).join(" ; ")));
  const loose = new Set();
  for (const l of labels.filter((q) => !["tick", "symbol"].includes(q.as))) for (const n of numbersIn(runs(l.s).filter((r) => !r.script).map((r) => r.t).join(""))) if (!said.has(n) && !said.has(n.replace("-", "")) && !/[A-Z][a-z]?\d/.test(l.s)) loose.add(n);
  if (loose.size) bad("numbers", `${[...loose].join(", ")} appear${loose.size > 1 ? "" : "s"} in the figure but not in the brief. Add ${loose.size > 1 ? "each" : "it"} to numbers with where it comes from ("given", "chosen", or the working).`);
  for (const [k, v] of Object.entries(fig.numbers ?? {})) if (!v) bad("numbers", `"${k}" has no source.`);
  // What the student has to work out must not be on show.
  if (fig.use === "question" && !(fig.answer?.length > 0)) bad("answer", "answer is missing. List what the student has to work out, so the checker can make sure the figure and its description don't show it.");
  for (const a of fig.answer ?? []) {
    const hit = (s) => { const i = norm(s).indexOf(norm(a)); return i >= 0 && !/[\w.]/.test(norm(s)[i - 1] ?? "") && !/\w/.test(norm(s)[i + norm(a).length] ?? ""); };
    for (const l of labels) if (hit(plain(l.s))) {
      if (l.as === "tick") notes.push(`"${plain(l.s)}" is on an axis and is also part of the answer. That is fine for an ordinary scale; make sure nothing points to it.`);
      else bad("answer", `the label "${plain(l.s)}" shows the answer "${a}".`);
    }
    for (const k of ["title", "desc"]) if (hit(fig[k] ?? "")) bad("answer", `${k} gives away the answer "${a}".`);
  }

  // ---- colour --------------------------------------------------------------------------------------
  const used = new Set(items.map((i) => i.color).filter((c) => MEANING.includes(c) || /Text$/.test(c ?? "")).map(family));
  if (fig.style === "desk") {
    const told = fig.colours ?? {};
    for (const c of used) if (!told[c]) bad("colour", `${c} is used but the brief doesn't say what it stands for. Add it to colours, or use a neutral (ink, sky, teal, yellow, green).`);
    for (const c of Object.keys(told)) if (!MEANING.includes(c)) bad("colour", `colours only lists cyan, indigo and coral; "${c}" doesn't carry meaning.`); else if (!items.some((i) => family(i.color) === c)) bad("colour", `the brief gives ${c} a meaning, but nothing is drawn in it.`);
    if (/,| and | or /.test(Object.values(told).join(" ; ").replace(/ ; /g, "")) && Object.values(told).some((v) => /,| or /.test(v))) bad("colour", "one colour, one meaning: a colour in the brief lists more than one thing.");
  } else {
    if (!fig.focus) bad("colour", 'focus is missing: say the one thing cyan points to, or "nothing" for an all-black figure.');
    const strong = items.some((i) => family(i.color) === "cyan" && i.color !== "cyanTint");
    if (fig.focus === "nothing" && strong) bad("colour", 'focus is "nothing", but something is drawn in cyan.');
    if (fig.focus && fig.focus !== "nothing" && !strong) bad("colour", `focus is "${fig.focus}", but nothing is cyan.`);
    const cy = own.filter((l) => l.color === "cyanText").length;
    if (cy > 3) bad("colour", `${cy} cyan labels. Cyan marks one thing; keep it to 3 labels or fewer.`);
  }

  // ---- layout --------------------------------------------------------------------------------------
  const pageOf = { light: rgb(TOKENS[fig.style].light.page), dark: rgb(TOKENS[fig.style].dark.page) };
  for (const l of labels) {
    const name = `"${plain(l.s).replace(/\n/g, " ")}"`, [x0, y0, x1, y1] = bounds(l.corners);
    if (x0 < 6 || y0 < 4 || x1 > W - 6 || y1 > H - 4) bad("edge", `${name} runs off or touches the edge: it spans x ${Math.round(x0)} to ${Math.round(x1)}, y ${Math.round(y0)} to ${Math.round(y1)} on a ${W} × ${H} canvas.`);
    // Two labels too close. Boxes are compared in page space.
    const tape = (q) => (items[q.z - 1]?.as === "tag" ? items[q.z - 1].lists[0] : null);
    for (const o of labels) if (o.z > l.z) {
      const [ta, tb] = [tape(l), tape(o)];
      if (ta || tb) {
        const p = bounds(ta ?? l.corners), q = bounds(tb ?? o.corners), dx = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), dy = Math.min(p[3], q[3]) - Math.max(p[1], q[1]);
        if (dx > 1 && dy > 1) { bad("overlap", `the tag of ${ta ? name : `"${plain(o.s).replace(/\n/g, " ")}"`} runs into ${ta ? `"${plain(o.s).replace(/\n/g, " ")}"` : name}. Move one of them by ${Math.ceil(Math.min(dx, dy)) + 6} or more.`); continue; }
      }
      const b = bounds(o.corners), gx = Math.max(b[0] - x1, x0 - b[2]), gy = Math.max(b[1] - y1, y0 - b[3]);
      if (gx < 7 && gy < 3) bad("overlap", `${name} and "${plain(o.s).replace(/\n/g, " ")}" touch near ${at([Math.max(x0, b[0]), Math.max(y0, b[1])])}. Move one of them by ${Math.ceil(Math.min(7 - gx, 3 - gy)) + 4} or more.`);
    }
    // Lines through words, and shapes on top of words, seen in the label's own frame.
    const back = invert(l.m), pad = -1.5, B = [l.box[0] + pad, l.box[1] + pad, l.box[2] - pad, l.box[3] - pad];
    let struck = null;
    for (let z = 0; z < items.length && !struck; z++) {
      const it = items[z];
      if (it.kind !== "stroke" || it.o < 0.15) continue;
      if (z < l.z && (FAINT.has(it.color) || (l.halo && (it.dash || it.color === "soft")))) continue;
      const half = it.w / 2, R = [B[0] - half, B[1] - half, B[2] + half, B[3] + half];
      for (const s of it.lists) {
        for (let i = 1; i < s.length && !struck; i++) {
          const pts = crossing(apply(back, s[i - 1]), apply(back, s[i]), R);
          if (!pts) continue;
          for (const q of pts) {
            const page = apply(l.m, q);
            if (!shows(it, page)) continue;
            if (z < l.z && items.slice(z + 1, l.z).some((c) => c.kind === "fill" && c.o > 0.95 && shows(c, page) && covers(c.lists, page))) continue;
            struck = { it, page };
            break;
          }
        }
        if (struck) break;
      }
    }
    if (struck) bad("collision", `a ${struck.it.as ?? `${struck.it.color} line`} crosses the words ${name} at ${at(struck.page)}. Move the label, or put it on a tag().`);
    // Contrast against what is really behind the words, in both themes.
    const spots = [0.08, 0.35, 0.65, 0.92].flatMap((u) => [0.2, 0.5, 0.8].map((v) => apply(l.m, [l.box[0] + (l.box[2] - l.box[0]) * u, l.box[1] + (l.box[3] - l.box[1]) * v])));
    if (!l.halo) for (const mode of ["light", "dark"]) {
      const T = TOKENS[fig.style][mode];
      let worst = 21, hue = "page";
      for (const p of spots) {
        let ground = pageOf[mode], h = "page";
        for (const it of items.slice(0, l.z)) if (it.kind === "fill" && it.as !== "shade" && shows(it, p) && covers(it.lists, p)) { const c = rgb(T[it.color]); ground = ground.map((v, i) => v * (1 - it.o) + c[i] * it.o); h = it.color; }
        const r = contrast(rgb(T[l.color]), ground);
        if (r < worst) { worst = r; hue = h; }
      }
      if (worst < 4.5) { bad("contrast", `${name} in ${l.color} on ${hue} is ${worst.toFixed(1)} to 1${mode === "dark" ? " in dark mode" : ""}; words need 4.5. Use ink, or put it on a lighter fill.`); break; }
    }
    const over = items.slice(l.z + 1).find((it) => it.kind === "fill" && it.o > 0.2 && it.as !== "shade" && spots.some((p) => shows(it, p) && covers(it.lists, p)));
    if (over) bad("covered", `${name} is partly hidden by a ${over.color} shape drawn later. Draw the label after it.`);
  }

  // ---- tags that hide the drawing ------------------------------------------------------------------
  items.forEach((t, z) => {
    if (t.as !== "tag") return;
    const words = items.slice(z + 1).find((i) => i.kind === "label"), [tx0, ty0, tx1, ty1] = bounds(t.lists[0]);
    const spots = [0.15, 0.5, 0.85].flatMap((u) => [0.25, 0.75].map((v) => [tx0 + (tx1 - tx0) * u, ty0 + (ty1 - ty0) * v]));
    const lost = (p) => items.slice(0, z).findLast((i) => i.kind === "fill" && i.o > 0.6 && i.as !== "shade" && shows(i, p) && covers(i.lists, p))?.color === t.color;
    if (fig.style === "desk" && t.color !== "page" && spots.filter(lost).length > 3) bad("colour", `the tag "${plain(words?.s ?? "")}" is ${t.color} on a ${t.color} background, so its tape can't be seen. Use { c: "paper" }.`);
    for (const it of items.slice(0, z)) {
      if (it.kind !== "stroke" || it.o < 0.9 || ["guide", "grid", "shade", "ground", "lead"].includes(it.as) || FAINT.has(it.color) || it.color === "soft") continue;
      let hidden = 0, where;
      for (const s of it.lists) for (let i = 1; i < s.length; i++) {
        const L = dist(s[i - 1], s[i]), n = Math.max(1, Math.ceil(L / 4));
        for (let j = 0; j < n; j++) { const p = [s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * (j + 0.5)) / n, s[i - 1][1] + ((s[i][1] - s[i - 1][1]) * (j + 0.5)) / n]; if (shows(it, p) && covers(t.lists, p) && !items.slice(items.indexOf(it) + 1, z).some((c) => c.kind === "fill" && c.o > 0.95 && shows(c, p) && covers(c.lists, p))) { hidden += L / n; where ??= p; } }
      }
      if (hidden > 6) { bad("hidden", `the tag "${plain(words?.s ?? "")}" covers ${Math.round(hidden)} units of a ${it.color} line near ${at(where)}. Move the tag into empty space and use name() to point at the line.`); break; }
    }
  });

  // ---- pointers ------------------------------------------------------------------------------------
  const leads = items.map((i, z) => ({ ...i, z })).filter((i) => i.as === "lead");
  leads.forEach((l, i) => {
    const s = l.lists[0], end = s.at(-1);
    const lands = items.some((it, z) => it.kind !== "label" && it.as !== "lead" && it.as !== "leadDot" && !["grid", "mask", "tag"].includes(it.as) && shows(it, end)
      && ((it.kind === "fill" && covers(it.lists, end)) || it.lists.some((q) => q.some((p, j) => dist(p, end) < 9 + (it.w ?? 0) / 2 || (j && nearSeg(end, q[j - 1], p) < 8 + (it.w ?? 0) / 2)))));
    if (!lands) bad("pointer", `the pointer ending at ${at(end)} doesn't touch anything. Aim it at the thing it names.`);
    leads.slice(i + 1).forEach((o) => { if (meet(s, o.lists[0])) bad("pointer", `the pointers ending at ${at(end)} and ${at(o.lists[0].at(-1))} cross. Swap the order of the labels.`); });
  });

  // ---- the frame -----------------------------------------------------------------------------------
  const ink = items.flatMap((i) => (i.kind === "label" ? i.corners : ["ground", "grid", "mask"].includes(i.as) ? [] : i.lists.flat().filter((p) => shows(i, p))));
  if (ink.length && use.width === 640) {
    const [x0, y0, x1, y1] = bounds(ink), gap = { left: x0, top: y0, right: W - x1, bottom: H - y1 };
    for (const [side, g] of Object.entries(gap)) {
      if (g < -2) bad("edge", `something is drawn ${Math.round(-g)} past the ${side} edge.`);
      const across = side === "left" || side === "right", other = side === "left" ? gap.right : gap.left;
      if (across ? g > 170 || (g > 96 && g - other > 50) : g > 60) bad("frame", `${Math.round(g)} of empty space on the ${side}. ${side === "bottom" ? `Make the canvas about ${Math.round(H - g + 22)} high.` : "Move or enlarge the drawing."}`);
    }
  }
  if (final) {
    if (use.maxKB && kb > use.maxKB) bad("size", `${kb} KB; a flashcard picture must be under ${use.maxKB} KB. Use fewer dots, grid lines or words.`);
    const count = (final.match(/<[a-z]/gi) ?? []).length;
    if (use.maxElements && count > use.maxElements) bad("size", `${count} elements; at most ${use.maxElements}.`);
    if (!use.maxKB && kb > 160) notes.push(`${kb} KB is large for a web figure.`);
  }
  return { errors: [...new Set(errors)], notes, labels };
}

function nearSeg(p, a, b) { const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / L2)); return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1])); }
function meet(p, q) {
  const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) if (o(p[i - 1], p[i], q[j - 1]) !== o(p[i - 1], p[i], q[j]) && o(q[j - 1], q[j], p[i - 1]) !== o(q[j - 1], q[j], p[i])) return true;
  return false;
}
