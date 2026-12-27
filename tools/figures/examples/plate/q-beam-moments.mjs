import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-beam-moments",
  use: "question",
  recipe: "free-body diagram",
  subject: "Physics 9702, turning effects of forces",
  point: "The beam balances; take moments about the pivot to find the weight W.",
  title: "A balanced beam",
  desc: "A uniform beam rests on a pivot at its centre. A 6.0 newton weight hangs 0.40 metres to the left of the pivot. An unknown weight W hangs 0.30 metres to the right.",
  focus: "the weight to find",
  answer: ["8.0 N", "8.0"],
  numbers: { "6.0 N": "given in the question", "0.40 m": "given in the question", "0.30 m": "given in the question" },
  size: [640, 390],
  draw: ({ rod, shape, ground, hatch, dim, guide, arrow, mass, text }) => {
    // 500 units per metre, so the two distances are in the true ratio.
    const x = 330, y = 122, k = 500, a = x - 0.4 * k, b = x + 0.3 * k, tri = [[x, y + 20], [x + 34, y + 84], [x - 34, y + 84]];
    return [
      guide([a, 60], [a, y]), guide([x, 60], [x, y]), guide([b, 60], [b, y]), dim([a, 60], [x, 60], "0.40 m"), dim([x, 60], [b, 60], "0.30 m"),
      ground(x - 76, x + 76, y + 84), shape(tri, "page"), hatch([[x, y + 20], [x + 34, y + 84], [x + 6, y + 84]], { gap: 5 }), rod(60, y, 540, 20),
      mass(a, y + 20), mass(b, y + 20, { w: 54, h: 46 }),
      arrow([a, y + 76], [a, y + 176], "force", { label: "6.0 N" }), arrow([b, y + 82], [b, y + 182], "force", { label: "*W*", focus: true }),
      text(x, y + 124, "pivot", { at: "middle" }),
    ];
  },
});
