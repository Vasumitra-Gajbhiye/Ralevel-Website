// node --test tools/figures/test.mjs
// Each rule is tested by breaking a good figure in one way and expecting that rule, and only that rule, to complain.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { check } from "./kit/check.mjs";
import { compile } from "./kit/compile.mjs";
import { curves } from "./kit/curves.mjs";
import { figure } from "./kit/index.mjs";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const run = (fig) => { let svg = ""; try { svg = compile(fig); } catch { /* check reports it */ } return check(fig, { final: svg, kb: svg.length / 1024 }).errors; };
const rules = (fig) => [...new Set(run(fig).map((e) => e.split(":")[0]))];

const wave = (x) => Math.sin(2 * Math.PI * x);
const notes = {
  id: "test-notes", use: "notes", recipe: "graph", subject: "Physics", point: "A wave repeats.", title: "A wave", desc: "A wave drawn about a middle line, with its first crest named.",
  colours: { cyan: "the wave" }, size: [640, 320],
};
const base = (k) => { const g = k.plot({ x: [0, 2], y: [-1.5, 1.5], at: [70, 50, 510, 230], crossAt: 0 }); return { g, parts: [g.frame, g.curve(wave), k.name(g.X(0.62), g.Y(1.2), "crest", g.p(0.25, 1))] }; };
const make = (changes = {}, extra = () => []) => figure({ ...notes, draw: (k) => { const { g, parts } = base(k); return [...parts, extra(k, g)]; }, ...changes });
const question = (changes = {}, label = "*F*") => figure({
  id: "q-test", use: "question", recipe: "free-body diagram", subject: "Physics", point: "Find the force.", title: "A crate on a bench", desc: "A crate on a flat bench, pulled to the right by one force.", focus: "the force to find", answer: ["12 N"], size: [640, 230],
  draw: (k) => [k.ground(20, 620, 180), k.block(120, 70, 200, 110), k.arrow([346, 130], [520, 130], "force", { focus: true, label })], ...changes,
});

test("a good figure of each style passes", () => { assert.deepEqual(run(make()), []); assert.deepEqual(run(question()), []); });

const broken = [
  ["brief", make({ point: "" })], ["brief", make({ desc: "Diagram of a wave drawn about a middle line, with a crest." })], ["brief", make({ title: "TODO" })],
  ["canvas", make({ size: [700, 320] })],
  ["colour", make({ colours: {} })], ["colour", make({ colours: { cyan: "the wave", coral: "amplitude" } })], ["colour", question({ focus: undefined })], ["colour", question({ focus: "nothing" })],
  ["text size", make({}, (k) => k.text(120, 300, "small", { size: 14 }))],
  ["words", make({}, (k) => k.text(120, 300, "a wave goes up and then comes down"))], ["words", make({}, (k) => k.text(120, 300, "WAVES"))],
  ["units", make({ numbers: { 3: "chosen" } }, (k) => k.text(120, 300, "3 m/s"))],
  ["numbers", make({}, (k) => k.text(120, 300, "3.7 cm"))],
  ["collision", make({}, (k, g) => k.text(g.X(1.12), g.Y(0.5), "a crest", { bold: true }))],
  ["hidden", make({}, (k, g) => k.tag(g.X(1.25), g.Y(0.9), "crest two"))],
  ["overlap", make({}, (k) => [k.text(300, 300, "one label"), k.text(330, 306, "another")])],
  ["overlap", make({}, (k) => [k.tag(300, 296, "one label"), k.tag(420, 302, "another")])],
  ["hidden", make({}, (k) => [k.stroke([[200, 296], [306, 296]], { c: "cyan", w: 6 }), k.tag(350, 296, "a label")])],
  ["colour", make({}, (k) => [k.fill(k.box(200, 270, 300, 48), "sky"), k.tag(350, 294, "lost tape")])],
  ["edge", make({}, (k) => k.text(600, 300, "too far"))],
  ["covered", make({}, (k) => [k.text(300, 300, "under"), k.fill(k.box(296, 280, 30, 30), "sky")])],
  ["contrast", make({}, (k) => [k.fill(k.box(290, 278, 90, 34), "indigo"), k.text(300, 302, "faint")])],
  ["pointer", make({}, (k) => k.name(420, 300, "nothing", [300, 316], { curl: 0 }))],
  ["frame", make({ size: [640, 460] })],
  ["raw svg", make({}, () => '<rect x="300" y="290" width="10" height="10" fill="var(--sky)"/>')], ["raw svg", make({}, () => '<path d="M300 300h10v10z" fill="#ff0000"/>')],
  ["answer", question({ answer: undefined })], ["answer", question({ numbers: { "12 N": "given" } }, "12 N")], ["answer", question({ desc: "A crate on a flat bench, pulled to the right by a force of 12 N." })],
  ["drawing", make({}, (k) => k.shape(k.box(300, 290, 20, 20), "purple"))], ["drawing", make({}, (k) => k.arrow([300, 300], [306, 300], "velocity"))], ["drawing", make({}, (k) => k.arrow([300, 300], [400, 300], "speed"))], ["drawing", make({}, (k) => k.text(300, 300, "🚀"))],
  ["labels", make({ use: "flashcard" }, (k) => Array.from({ length: 6 }, (_, i) => k.text(90 + i * 80, 306, "abcdef"[i], { size: 26 })))],
];
broken.forEach(([rule, fig], i) => test(`catches ${rule} (${i + 1})`, () => assert.ok(rules(fig).includes(rule), `expected "${rule}", got: ${run(fig).join(" | ") || "nothing"}`)));

const examples = ["desk", "plate"].flatMap((d) => fs.readdirSync(path.join(ROOT, "examples", d)).map((f) => path.join(ROOT, "examples", d, f)));
const load = async (f) => (await import(pathToFileURL(f))).default;

test("every example passes, and builds the same twice", async () => {
  for (const f of examples) { const fig = await load(f); assert.deepEqual(run(fig), [], path.basename(f)); assert.equal(compile(fig), compile(fig)); }
});

test("an answer may be a mark on an axis, but not a label", () => {
  const graph = (extra) => question({ focus: "nothing", numbers: { 30: "given" }, answer: ["30"], size: [640, 400], draw: (k) => { const g = k.plot({ x: [0, 40], y: [0, 4], at: [80, 60, 500, 260], xName: "*t* / s", yName: "*v* / m s^−1", xTicks: [10, 20, 30, 40] }); return [g.frame, g.curve((x) => x / 10), extra(k, g)]; } });
  assert.deepEqual(run(graph(() => "")), []);
  assert.ok(rules(graph((k, g) => k.text(g.X(5), g.Y(3), "30"))).includes("answer"));
});

test("flashcard words start at a size the checker accepts", () => {
  const f = make({ use: "flashcard" });
  assert.deepEqual(run(f), []);
});

test("new makes a file that runs, asks for a full brief and keeps nothing from the example's", async () => {
  const cli = (...a) => spawnSync(process.execPath, [path.join(ROOT, "fig.mjs"), ...a], { encoding: "utf8" });
  for (const [use, like, needs] of [["question", "potential-divider", ["focus", "answer"]], ["flashcard", "q-osmosis-bars", ["colours", "answer"]], ["notes", "wave-measurements", ["colours"]]]) {
    const id = `test-new-${use}`, file = path.join(ROOT, "figures", `${id}.mjs`);
    try {
      const made = cli("new", id, "--use", use, "--like", like);
      assert.equal(made.status, 0, made.stderr);
      const fig = await load(file);
      for (const key of ["subject", "point", "title", "desc", "numbers", ...needs]) assert.match(JSON.stringify(fig[key] ?? ""), /TODO/, `${use}: ${key}`);
      assert.match(cli("build", id).stdout, /brief: /);
      fs.writeFileSync(file, "export default {");
      const list = cli("list", "wave");
      assert.equal(list.status, 0, "one broken file must not stop list"); assert.match(list.stdout, /can't be read yet/);
    } finally { fs.rmSync(file, { force: true }); }
  }
});

test("the ready-made curves have the shapes the subjects say they do", () => {
  const near = (a, b, d = 0.02) => assert.ok(Math.abs(a - b) <= d, `${a} should be ${b}`), bend = (f, x, h = 0.1) => f(x + h) - 2 * f(x) + f(x - h);
  const e = curves.enzymeTemperature, [best, top] = e.top;
  for (const x of [1, 2, 3, 4]) assert.ok(bend(e, x) > 0, "an enzyme's rate climbs more and more steeply");
  near(e(best), top); assert.ok(e(0) > 0 && e(10) < 0.1 && best - 5 > 0);
  assert.ok(curves.averageCost.lowest.every((v, i) => Math.abs(v - [curves.averageCost.lowest[0], curves.marginalCost(curves.averageCost.lowest[0])][i]) < 0.01), "marginal cost cuts average cost at its lowest");
  near(curves.marginalCost(curves.averageVariableCost.lowest[0]), curves.averageVariableCost.lowest[1]);
  near(curves.titration()(25), 7); near(curves.titration()(0), 1); near(curves.titration({ acid: "weak" })(12.5), 4.76); near(curves.titration({ acid: "weak" })(25), 8.73); near(curves.titration({ alkali: "weak" })(25), 5.28);
  near(curves.decay(curves.decay.half) / curves.decay(0), 0.5); near(curves.saturation(curves.saturation.half) / curves.saturation.limit, 0.5); near(curves.oxygen(3.5)(3.5), 50);
  const area = (f) => Array.from({ length: 60000 }, (_, i) => f(i / 1000 + 0.0005) / 1000).reduce((a, b) => a + b);
  near(area(curves.boltzmann(2.2)) / area(curves.boltzmann(3)), 1, 0.01);
  near(Math.max(...Array.from({ length: 500 }, (_, i) => curves.actionPotential(i / 100))), 42, 4); near(curves.actionPotential(0), -70); near(curves.actionPotential(5), -70, 0.5);
});

test("finished files need no font, stylesheet or variable", async () => {
  for (const f of examples) assert.doesNotMatch(compile(await load(f)), /<text|<label|var\(--|class=|style=|role="(?!img)|NaN|undefined/, path.basename(f));
});

test("every example the guide names exists, and every example is in the guide", () => {
  const recipes = fs.readFileSync(path.join(ROOT, "guide/recipes.md"), "utf8"), ids = examples.map((f) => path.basename(f, ".mjs"));
  for (const id of ids) assert.ok(recipes.includes(`\`${id}\``), `${id} is missing from recipes.md`);
  for (const [, id] of recipes.matchAll(/`((?:q-|card-|cover-)[a-z0-9-]+)`/g)) assert.ok(ids.includes(id), `recipes.md names ${id}, which doesn't exist`);
});

test("every part is in the guide", () => {
  const parts = fs.readFileSync(path.join(ROOT, "guide/parts.md"), "utf8"), missing = Object.keys(curves).filter((n) => !new RegExp(`\\.${n}\\b`).test(parts));
  let kit; figure({ ...notes, draw: (k) => { kit = k; return []; } }).source();
  const helpers = new Set(["style", "desk", "rnd", "flat", "colour", "SIZE", "labelInk", "W", "H", "mask", "squares", "dist", "bounds", "inside", "seedOf", "f", "rad", "components", "materials", "curves"]);
  for (const n of Object.keys(kit)) if (!helpers.has(n) && !new RegExp(`\\b${n}\\b`).test(parts)) missing.push(n);
  assert.deepEqual(missing, []);
});

test("the website's flashcard tool accepts our flashcards and the skeletons", async (t) => {
  const src = fs.readFileSync(path.join(ROOT, "../../apps/website/src/lib/flashcards/agent/diagrams.ts"), "utf8");
  const list = (name) => new Set(src.match(new RegExp(`const ${name} = words\\(\\s*[\`"]([^\`"]*)`))?.[1].trim().split(/\s+/));
  const tags = list("ELEMENTS"), attrs = list("ATTRIBUTES");
  if (tags.size < 5 || attrs.size < 5) return t.skip("diagrams.ts has changed shape; check the lists by hand");
  const files = [...(await Promise.all(examples.map(load))).filter((f) => f.use === "flashcard").map((f) => [f.id, compile(f)]), ...["desk", "plate"].map((s) => [s, fs.readFileSync(path.join(ROOT, `guide/skeleton-${s}.svg`), "utf8")])];
  for (const [id, svg] of files) for (const [, tag, rest] of svg.matchAll(/<([a-zA-Z]+)((?:\s[^>]*)?)>/g)) {
    assert.ok(tags.has(tag), `${id}: <${tag}>`);
    for (const [, a] of rest.matchAll(/\s([\w:-]+)="/g)) assert.ok(a === "xmlns" || attrs.has(a), `${id}: ${a}`);
  }
});
