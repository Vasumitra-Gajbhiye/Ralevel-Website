#!/usr/bin/env node
// The figure tool. `node tools/figures/fig.mjs` prints what it can do.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { check } from "./kit/check.mjs";
import { compile } from "./kit/compile.mjs";
import { outline } from "./kit/type.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(ROOT, "out");
const DIRS = ["figures", "examples"].map((d) => path.join(ROOT, d));
const rel = (p) => path.relative(process.cwd(), p) || ".";
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".mjs") ? [path.join(d, e.name)] : [])) : []);
const files = () => DIRS.flatMap(walk).map((file) => ({ id: path.basename(file, ".mjs"), file, kind: path.relative(ROOT, file).split(path.sep)[0] }));

async function load(id) {
  const hits = files().filter((f) => f.id === id.replace(/\.mjs$/, "").split("/").at(-1));
  if (!hits.length) throw new Error(`No figure called "${id}". See the list: node ${rel(path.join(ROOT, "fig.mjs"))} list`);
  if (hits.length > 1) throw new Error(`Two figures are called "${id}": ${hits.map((h) => rel(h.file)).join(" and ")}. Rename one.`);
  const fig = (await import(pathToFileURL(hits[0].file))).default;
  if (fig?.id !== hits[0].id) throw new Error(`${rel(hits[0].file)}: its id is "${fig?.id}", but the file is called "${hits[0].id}". They must match.`);
  return { fig, ...hits[0] };
}

async function build(id, { to, dark, quiet } = {}) {
  const { fig, kind } = await load(id);
  let svg = "";
  try { svg = compile(fig); } catch { /* check() reports the same error with its reason */ }
  const kb = Math.ceil(Buffer.byteLength(svg) / 1024), result = check(fig, { final: svg, kb });
  if (svg) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `${id}.svg`), svg);
    if (dark) fs.writeFileSync(path.join(OUT, `${id}.dark.svg`), compile(fig, { mode: "dark" }));
    if (!quiet) { const { proof } = await import("./kit/render.mjs"); await proof(svg, path.join(OUT, `${id}.proof.png`)); }
  }
  const ok = !result.errors.length;
  if (to && ok) { fs.mkdirSync(to, { recursive: true }); fs.writeFileSync(path.join(to, `${id}.svg`), svg); }
  if (to && fig.use === "flashcard" && ok) { const { png } = await import("./kit/render.mjs"); fs.writeFileSync(path.join(to, `${id}.png`), (await png(svg, 1280)).data); }
  return { ...result, ok, fig, kind, svg, kb };
}

const report = (id, r) => {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${id}  (${r.fig.use}, ${r.fig.size.join(" × ")}, ${r.kb} KB)`);
  r.errors.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));
  r.notes.forEach((n) => console.log(`  note: ${n}`));
};
const flag = (args, name) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args[i + 1]?.startsWith("--") || args[i + 1] === undefined ? true : args[i + 1]; };

const commands = {
  async build(args) {
    const ids = args.filter((a, i) => !a.startsWith("--") && !["--to"].includes(args[i - 1]));
    if (!ids.length) throw new Error("Say which figure: build <id>");
    let failed = 0;
    for (const id of ids) {
      const r = await build(id, { to: flag(args, "to"), dark: args.includes("--dark") });
      report(id, r);
      if (!r.ok) failed++;
      if (r.svg) console.log(`  Look at it now: ${path.join(OUT, `${id}.proof.png`)}`);
      if (r.ok && flag(args, "to")) console.log(`  Saved to ${flag(args, "to")}`);
    }
    if (failed) { console.log("\nFix every numbered line and build again. A figure that fails is not finished."); process.exitCode = 1; }
    else console.log("\nThe checker can't see everything. Open the picture and go through the checklist in tools/figures/README.md, step 5.");
  },
  async check() {
    const list = files();
    const results = await Promise.all(list.map(async ({ id }) => [id, await build(id, { quiet: true }).catch((e) => ({ ok: false, errors: [e.message], notes: [], kb: 0, fig: { use: "?", size: ["?"] } }))]));
    results.filter(([, r]) => !r.ok).forEach(([id, r]) => report(id, r));
    const bad = results.filter(([, r]) => !r.ok).length;
    console.log(`${results.length - bad} of ${results.length} figures pass.`);
    if (bad) process.exitCode = 1;
  },
  async list(args) {
    const word = args.filter((a) => !a.startsWith("--")).join(" ").toLowerCase();
    const rows = (await Promise.all(files().map(async ({ id, file, kind }) => load(id).then(({ fig }) => ({ id, file, kind, fig }), (e) => void console.log(`(${rel(file)} can't be read yet: ${e.message.split("\n")[0]})\n`))))).filter(Boolean);
    const hits = rows.filter(({ id, fig }) => !word || [id, fig.use, fig.subject, fig.point, fig.recipe, fig.style].join(" ").toLowerCase().includes(word));
    for (const { id, file, fig } of hits) console.log(`${id}\n    ${fig.use} · ${fig.recipe} · ${fig.subject}\n    ${fig.point}\n    ${rel(file)}`);
    console.log(`\n${hits.length} figures.`);
  },
  async new(args) {
    const id = args.find((a) => !a.startsWith("--")), use = flag(args, "use"), like = flag(args, "like");
    if (!id || !use || !like) throw new Error("Use: new <id> --use notes|flashcard|cover|question|question-cover --like <example id>");
    if (files().some((f) => f.id === id)) throw new Error(`There is already a figure called "${id}".`);
    const src = await load(like);
    if (src.fig.use !== use) console.log(`Note: ${like} is a ${src.fig.use} figure and yours is ${use}. ${src.fig.style === (use.startsWith("question") ? "plate" : "desk") ? "" : "The style changes with it, so check every colour name."}`);
    // The brief is written afresh, so no fact from the example can be left behind.
    const plate = use.startsWith("question"), asks = plate || use === "flashcard";
    const brief = [
      `id: "${id}"`, `use: "${use}"`, `recipe: "${src.fig.recipe}"`, 'subject: "TODO: subject, code and topic"', 'point: "TODO: the one thing this figure shows"', 'title: "TODO"', 'desc: "TODO: what is drawn, for someone who can\'t see it"',
      ...(plate ? ['focus: "TODO: the one thing cyan points to, or nothing"'] : ['colours: { cyan: "TODO: what it stands for, or remove colours" }']),
      ...(asks && use !== "question-cover" ? ['answer: ["TODO: what the student must work out"]'] : []), 'numbers: { "TODO": "TODO: where it comes from, or remove numbers" }', `size: [${src.fig.size.join(", ")}]`,
    ];
    const text = fs.readFileSync(src.file, "utf8"), head = text.match(/figure\(\{\n/), at = text.search(/^  draw: /m);
    if (!head || at < 0) throw new Error(`${rel(src.file)} isn't laid out like the examples. Copy another one.`);
    const s = text.slice(0, head.index + head[0].length).replace(/^\/\/.*\n/gm, "").replace('"../../kit/', '"../kit/') + brief.map((l) => `  ${l},\n`).join("") + text.slice(at).replace(/\n  numbers: [^\n]*\n\}\);/, "\n});");
    const file = path.join(ROOT, "figures", `${id}.mjs`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, s);
    console.log(`Made ${rel(file)} from ${like}. Fill in the brief first, then change the drawing.`);
  },
  async sheet() {
    const { contactSheet, png, loadSharp } = await import("./kit/render.mjs"), { partsSheet, partsPages } = await import("./kit/parts-sheet.mjs"), { mistakesSheet } = await import("./kit/mistakes-sheet.mjs");
    const dir = path.join(ROOT, "guide", "pictures"), caption = (id, w) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 26"><path d="${outline("desk", id, { size: 19 })}" transform="translate(2 18)" fill="#0b2b45"/></svg>`;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const all = await Promise.all(files().filter((f) => f.kind === "examples").map(async ({ id }) => { const { fig } = await load(id); return { id, fig, svg: compile(fig), wide: fig.size[0] > 1000 }; }));
    const jobs = [], order = (a, b) => b.wide - a.wide || a.fig.recipe.localeCompare(b.fig.recipe) || a.id.localeCompare(b.id);
    for (const style of ["desk", "plate"]) {
      const set = all.filter((a) => a.fig.style === style).sort(order), per = 9;
      for (let i = 0; i < set.length; i += per) jobs.push(contactSheet(set.slice(i, i + per), path.join(dir, `examples-${style}-${i / per + 1}.png`), { caption, cols: 3 }));
      for (const s of [...Array.from({ length: partsPages }, (_, p) => partsSheet(style, p + 1)), mistakesSheet(style)]) jobs.push(png(compile(s), s.size[0]).then(({ data }) => loadSharp()(data).png({ palette: true, quality: 88, effort: 9 }).toFile(path.join(dir, `${s.id}.png`))));
    }
    await Promise.all(jobs);
    console.log(`Drew ${jobs.length} picture sheets in ${rel(dir)}.`);
  },
};

const HELP = `Figures for r/alevel. Read tools/figures/README.md first.

  list [word]                                 examples and figures, with the point each one makes
  new <id> --use <use> --like <example id>    start a figure from the closest example
  build <id> [--to <folder>] [--dark]         draw it, check it, and make a picture to look at
  check                                       check every figure
  sheet                                       redraw the picture sheets in guide/pictures

  use is notes, flashcard, cover (Desk ink) or question, question-cover (Two-ink plate).`;

const [cmd, ...args] = process.argv.slice(2);
if (!commands[cmd]) console.log(HELP);
else await commands[cmd](args).catch((e) => { console.error(`Error: ${e.message}`); process.exitCode = 1; });
