// Slips the kit has seen, next to the same figure done right. For the guide only: the left ones would fail the checker or the eye.
import { figure } from "./index.mjs";

const W = 1300, CW = 600, CH = 300;
const wave = (t) => Math.sin(2 * Math.PI * t);

const PAIRS = {
  desk: [
    ["a label sitting on a line", "a tag in empty space, with a pointer", (k) => { const g = graph(k); return [g.frame, g.curve(wave), k.text(g.X(0.42), g.Y(0.62), "amplitude", { bold: true })]; },
      (k) => { const g = graph(k); return [g.frame, g.curve(wave), k.dim(g.p(1.25, 0), g.p(1.25, 1), "", { c: "coral" }), k.name(g.X(0.86), g.Y(1.32), "amplitude", g.p(1.25, 0.6), { c: "coralTint", from: "right", curl: -0.15 })]; }],
    ["colour used as decoration", "one colour, one meaning", (k) => [["displacement", "coralTint", "coral"], ["velocity", "green", "indigo"], ["acceleration", "yellow", "cyan"]].map(([s, c, l], i) => [k.stroke([[60, 90 + i * 70], [250, 90 + i * 70]], { c: l, w: 6 }), k.tag(400, 90 + i * 70, s, { c })]),
      (k) => [["displacement", "indigoTint"], ["velocity", "cyanTint"], ["acceleration", "coralTint"]].map(([s, c], i) => [k.arrow([60, 90 + i * 70], [250, 90 + i * 70], s), k.tag(400, 90 + i * 70, s, { c })])],
    ["a sentence in the picture", "a word here, the rest in the caption", (k) => [scene(k), k.text(40, 60, "The ball accelerates downwards at g because\nthe only force acting on it is its weight", { size: 21 })], (k) => [scene(k), k.arrow([330, 150], [330, 244], "force", { label: "weight", size: 24 })]],
  ],
  plate: [
    ["the figure gives the answer away", "it marks what to find", (k) => [beam(k), k.arrow([420, 186], [420, 276], "force", { label: "8.0 N" })], (k) => [beam(k), k.arrow([420, 186], [420, 276], "force", { label: "*W*", focus: true })]],
    ["cyan on everything", "cyan on the one thing asked about", (k) => { const g = trap(k, "cyan"); return [g.frame, k.shade(g.area(() => 12, 4, 10)), g.line([[0, 0], [4, 12], [10, 12], [15, 0]], { c: "cyan" }), k.text(430, 80, "train", { c: "cyanText", bold: true })]; },
      (k) => { const g = trap(k); return [g.frame, k.shade(g.area(() => 12, 4, 10)), g.line([[0, 0], [4, 12], [10, 12], [15, 0]])]; }],
    ["a curve drawn by guesswork", "a curve worked out from its rule", (k) => [k.stroke(k.smooth([[190, 66], [330, 80], [440, 110], [500, 180], [512, 270]], 12), { w: 2.2, dash: "7 6" }), cliff(k)], (k) => [k.stroke(k.sample((x) => 66 + 204 * ((x - 190) / 322) ** 2, 190, 512, 40), { w: 2.2, dash: "7 6" }), cliff(k)]],
  ],
};
const graph = (k) => k.plot({ x: [0, 2], y: [-1.6, 1.6], at: [60, 60, 480, 220], crossAt: 0 });
const scene = (k) => [k.ground(40, 560, 300), k.ball(330, 130, 20)];
const beam = (k) => [k.rod(60, 110, 480, 18), k.shape([[300, 128], [330, 186], [270, 186]], "page"), k.ground(230, 370, 186), k.mass(180, 128), k.mass(420, 128), k.arrow([180, 186], [180, 260], "force", { label: "6.0 N" })];
const trap = (k) => k.plot({ x: [0, 16], y: [0, 14], at: [80, 50, 430, 210], xTicks: [0, 4, 10, 15], yTicks: [0, 12] });
const cliff = (k) => [k.shape([[30, 78], [180, 78], [176, 150], [184, 210], [180, 282], [30, 282]], "page"), k.ground(180, 570, 282), k.ball(190, 66, 11), k.arrow([206, 66], [300, 66], "velocity")];

export const mistakesSheet = (style) => figure({
  id: `mistakes-${style}`, use: "sheet", style, size: [W, 60 + PAIRS[style].length * (CH + 80)], title: "Slips and how to put them right", desc: "Pairs of figures: the slip on the left, the fix on the right.",
  draw: (k) => PAIRS[style].map(([bad, good, a, b], i) => {
    const y = 40 + i * (CH + 80);
    return [k.verdict(50, y + 14, false), k.text(84, y + 23, bad, { bold: true, size: 26 }), k.verdict(W / 2 + 50, y + 14, true), k.text(W / 2 + 84, y + 23, good, { bold: true, size: 26 }), k.move(30, y + 34, a(k)), k.move(W / 2 + 30, y + 34, b(k)), i ? k.guide([30, y - 20], [W - 30, y - 20]) : ""];
  }),
});
