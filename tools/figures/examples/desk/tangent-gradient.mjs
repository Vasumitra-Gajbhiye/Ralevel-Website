import { figure } from "../../kit/index.mjs";

const y = (x) => 0.25 * x * x + 0.5;

export default figure({
  id: "tangent-gradient",
  use: "notes",
  recipe: "graph with measurements",
  subject: "Maths 9709, differentiation",
  point: "The gradient of a curve at a point is the gradient of the tangent there; chords get closer to it as Q slides to P.",
  title: "From chord to tangent",
  desc: "A curve that gets steeper. P and Q are points on it, joined by a dashed chord. The tangent at P touches the curve only there. An arrow shows Q sliding down the curve towards P.",
  colours: { cyan: "the curve", coral: "the tangent" },
  size: [640, 420],
  draw: ({ plot, stroke, name, text, tag, curve }) => {
    const g = plot({ x: [0, 6], y: [0, 8.4], at: [66, 58, 520, 308], xName: "*x*", yName: "*y*", size: 25 }), p = 2.6, q = 4.7;
    const slope = (y(q) - y(p)) / (q - p), chord = (x) => y(p) + slope * (x - p);
    return [
      g.frame, stroke([g.p(1.75, chord(1.75)), g.p(5.35, chord(5.35))], { w: 2.6, dash: "8 9" }), g.curve(y, { to: 5.45 }), g.tangent(y, p, 1.75),
      g.dot(p, y(p), { c: "ink" }), g.dot(q, y(q), { c: "ink" }),
      text(g.X(p) - 14, g.Y(y(p)) - 12, "P", { at: "end", bold: true, size: 26 }), text(g.X(q) + 14, g.Y(y(q)) + 18, "Q", { bold: true, size: 26 }),
      name(500, g.Y(2.6), "tangent at P", g.p(4, y(p) + 0.5 * p * 1.4), { c: "coralTint", from: "top", curl: -0.1 }), name(g.X(2.45), g.Y(6.9), "chord PQ", g.p(4.2, chord(4.2)), { from: "right", curl: 0.12 }),
      name(g.X(0.95), g.Y(3.4), "*y* = f(*x*)", g.p(1.1, y(1.1)), { c: "cyanTint", from: "bottom", curl: 0 }),
    ];
  },
});
