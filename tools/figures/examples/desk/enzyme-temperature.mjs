import { figure } from "../../kit/index.mjs";

export default figure({
  id: "enzyme-temperature",
  use: "notes",
  recipe: "sketch graph",
  subject: "Biology 9700, enzymes",
  point: "An enzyme works faster as it warms, until it denatures and the rate falls steeply.",
  title: "Rate of an enzyme reaction against temperature",
  desc: "Rate of reaction against temperature, with no values. The curve starts low, rises more and more steeply to a rounded peak marked optimum, then falls steeply to zero. The rising part is marked more collisions and the falling part is marked enzyme denatures.",
  colours: { cyan: "rate of reaction", coral: "the enzyme losing its shape" },
  size: [640, 400],
  draw: ({ plot, curves, guide, name, tag }) => {
    const g = plot({ x: [0, 10], y: [0, 10], at: [84, 58, 500, 280], xName: "temperature", yName: "rate of reaction" });
    const rate = curves.enzymeTemperature, [best, top] = rate.top;
    return [
      g.frame,
      guide(g.p(best, 0), g.p(best, top)),
      g.curve(rate, { to: best }), g.curve(rate, { from: best, c: "coral" }),
      g.dot(best, top, { c: "ink" }),
      tag(g.X(best), g.Y(top) - 38, "optimum", { c: "yellow" }),
      name(g.X(2.1), g.Y(6.5), "more\ncollisions", g.p(3.8, rate(3.8)), { c: "cyanTint", from: "bottom" }),
      name(g.X(8.9), g.Y(8), "enzyme\ndenatures", g.p(7.35, rate(7.35)), { c: "coralTint", from: "bottom" }),
    ];
  },
});
