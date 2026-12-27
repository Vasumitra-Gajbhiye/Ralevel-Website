import { figure } from "../../kit/index.mjs";

// A production possibility curve: the most of each good the economy can make when it uses all its resources.
// Modelled as a quarter circle of radius 10, which bows outwards from the origin (rising opportunity cost).
const curve = (x) => Math.sqrt(100 - x * x), A = 2.6, B = 7.8;

export default figure({
  id: "production-possibility-curve",
  use: "notes",
  recipe: "economics diagram",
  subject: "Economics 9708, production possibility curve",
  point: "Moving along the curve to make more consumer goods means giving up some capital goods.",
  title: "A production possibility curve",
  desc: "Consumer goods across the bottom, capital goods up the side. A curve bows outwards from the origin. Points A and B sit on it, with B further right. Dashed guides run from A and B to both axes. An arrow down the side shows the capital goods given up, and an arrow along the bottom shows the consumer goods gained.",
  colours: { cyan: "what can be made", coral: "the change from A to B" },
  size: [640, 400],
  draw: ({ plot, guide, arrow, tag }) => {
    const g = plot({ x: [0, 10], y: [0, 10], at: [92, 60, 480, 270], xName: "consumer goods", yName: "capital goods" });
    return [
      g.frame,
      g.curve(curve, { from: 0.05, to: 9.95, c: "cyan" }),
      // What is given up, down the side, and what is gained, along the bottom.
      guide(g.p(0, curve(A)), g.p(A, curve(A))), guide(g.p(0, curve(B)), g.p(B, curve(B))), guide(g.p(A, curve(A)), g.p(A, 0)), guide(g.p(B, curve(B)), g.p(B, 0)),
      arrow([g.X(0.55), g.Y(curve(A))], [g.X(0.55), g.Y(curve(B))], "change"), arrow([g.X(A), g.Y(0.6)], [g.X(B), g.Y(0.6)], "change"),
      tag(g.X(0.55) + 74, g.Y(8), "given up", { c: "coralTint" }), tag(g.X((A + B) / 2), g.Y(1.75), "gained", { c: "coralTint" }),
      g.dot(A, curve(A), { c: "ink" }), g.dot(B, curve(B), { c: "ink" }),
      tag(g.X(A) + 26, g.Y(curve(A)) - 24, "A"), tag(g.X(B) + 30, g.Y(curve(B)) - 16, "B"),
    ];
  },
});
