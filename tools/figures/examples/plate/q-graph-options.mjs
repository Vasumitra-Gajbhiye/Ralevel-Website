import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-graph-options",
  use: "question",
  recipe: "multiple-choice pictures",
  subject: "Physics 9702, topic 2.1",
  point: "Pick the displacement–time graph for an object that starts from rest and has constant acceleration.",
  title: "Four displacement–time graphs",
  desc: "Graph A is a straight line rising from the origin. Graph B is a horizontal line above the axis. Graph C starts flat at the origin and curves upwards more and more steeply. Graph D rises steeply at first and then levels off.",
  focus: "nothing",
  answer: ["constant acceleration", "correct"],
  size: [640, 520],
  draw: ({ plot, text }) => {
    // Same axes, same size, same line weight for all four, so nothing hints at the answer.
    const shapes = { A: (t) => 0.9 * t, B: () => 0.55, C: (t) => 0.95 * t * t, D: (t) => 0.95 * (1 - (1 - t) ** 2.4) };
    return Object.entries(shapes).map(([k, fn], i) => {
      const left = 70 + (i % 2) * 312, top = 52 + Math.floor(i / 2) * 252, g = plot({ x: [0, 1], y: [0, 1], at: [left, top, 210, 150], xName: "*t*", yName: "*s*" });
      return [g.frame, g.curve(fn), text(left - 46, top + 88, k, { bold: true, size: 30 })];
    });
  },
});
