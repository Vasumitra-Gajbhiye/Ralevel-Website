import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-ladder-wall",
  use: "question",
  recipe: "free-body diagram",
  subject: "Physics, mechanics",
  point: "Find the force of the wall on the ladder.",
  title: "A ladder against a wall",
  desc: "A uniform ladder, 5.0 metres long, leans with its top against a smooth vertical wall and its foot on rough horizontal ground, 3.0 metres from the wall. Its weight of 180 newtons acts down at its middle. The wall pushes horizontally on the top with force F.",
  focus: "the force of the wall on the ladder",
  answer: ["67.5 N", "67.5", "68 N"],
  numbers: { "5.0 m": "given in the question", "3.0 m": "given in the question", "180 N": "given in the question" },
  size: [640, 432],
  draw: ({ shape, wall, ground, dim, guide, arrow, text }) => {
    // The ladder is to scale, 75 units per metre: 3.0 m along the ground and 5.0 m long.
    // Both arrows are the same length, so F can't be measured against the weight.
    const k = 75, X = 500, base = 344, foot = X - 3 * k, top = base - 4 * k;
    const mid = [(foot + X) / 2, (base + top) / 2];
    // Half the ladder's width, cut level at the ground and upright at the wall.
    const fx = 8.75, wy = 11.7;
    return [
      wall(X, 16, base), ground(130, X + 14, base),
      shape([[foot - fx, base], [foot + fx, base], [X, top + wy], [X, top - wy]], "page"),
      guide([foot, base + 10], [foot, base + 58]), guide([X, base + 10], [X, base + 58]),
      dim([foot, base + 50], [X, base + 50], "3.0 m"),
      arrow(mid, [mid[0], mid[1] + 100], "force", { label: "180 N" }),
      arrow([X, top], [X - 100, top], "force", { label: "*F*", focus: true }),
      text(mid[0] - 22, mid[1] - 30, "5.0 m ladder", { at: "end" }),
      text(X + 30, 160, "smooth\nwall"),
      text(90, base + 40, "rough ground"),
    ];
  },
});
