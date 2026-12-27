import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-magnification",
  use: "question",
  recipe: "read the scale",
  subject: "Biology 9700, microscopy",
  point: "Use the scale bar to find the real length of the mitochondrion between X and Y.",
  title: "A mitochondrion with a scale bar",
  desc: "A long oval mitochondrion with a smooth outer membrane and a deeply folded inner membrane. Its ends are marked X and Y. A scale bar below is marked 0.5 micrometres and is a quarter of the length from X to Y.",
  focus: "the length to find",
  answer: ["2.0 μm", "2 μm", "2.0"],
  numbers: { "0.5 μm": "given in the question" },
  size: [640, 380],
  draw: ({ blob, oval, stroke, dim, guide, text, dots, fill, inside }) => {
    // X to Y is 480 units and the bar is 120, so the length is exactly 4 bars.
    const c = [320, 176], outer = oval(...c, 240, 96), folds = [];
    for (let i = 0; i < 7; i++) { const x = 146 + i * 58, up = i % 2, h = 82 * Math.sqrt(1 - ((x - 320) / 232) ** 2), a = c[1] + (up ? -h : h), b = c[1] + (up ? h * 0.42 : -h * 0.42); folds.push([[x - 8, a], [x - 9, (a + b) / 2], [x - 6, b], [x, b + (up ? 9 : -9)], [x + 6, b], [x + 9, (a + b) / 2], [x + 8, a]]); }
    return [
      blob(outer, "page", { w: 2.2 }), fill(oval(...c, 228, 84), "page"), dots(oval(...c, 224, 80), { c: "ink", size: 0.9, gap: 11 }), blob(oval(...c, 228, 84), "none", { w: 1.6 }),
      folds.map((p) => [fill(p, "page"), stroke(p, { w: 1.6 })]),
      guide([80, 176], [80, 40]), guide([560, 176], [560, 40]), dim([80, 44], [560, 44], "", { c: "cyan" }), text(60, 52, "X", { bold: true, at: "end", size: 28 }), text(580, 52, "Y", { bold: true, size: 28 }),
      stroke([[80, 326], [200, 326]], { w: 6 }), text(216, 334, "0.5 μm", { bold: true }),
    ];
  },
});
