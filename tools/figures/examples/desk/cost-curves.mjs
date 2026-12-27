import { figure } from "../../kit/index.mjs";

export default figure({
  id: "cost-curves",
  use: "notes",
  recipe: "sketch graph",
  subject: "Economics 9708, costs of production",
  point: "Marginal cost cuts average cost at the lowest point of average cost.",
  title: "Marginal and average cost",
  desc: "Cost against output. Average cost is a wide U shape. Marginal cost dips early and then climbs, crossing average cost exactly at its lowest point, which is marked with a dot and a dashed line down to the output axis.",
  colours: { cyan: "average cost", coral: "marginal cost" },
  size: [640, 400],
  draw: ({ plot, curves, guide, name, text }) => {
    const g = plot({ x: [0, 11], y: [0, 10], at: [84, 58, 490, 280], xName: "output", yName: "cost" });
    const [q, cost] = curves.averageCost.lowest;
    return [
      g.frame, guide(g.p(q, 0), g.p(q, cost)),
      g.curve(curves.averageCost, { to: 10.6 }), g.curve(curves.marginalCost, { to: 10.6, c: "coral" }),
      g.dot(q, cost, { c: "ink" }),
      name(g.X(5.3), g.Y(7.2), "lowest\naverage cost", g.p(q, cost), { from: "bottom" }),
      text(g.X(1.9), g.Y(8.4), "AC", { bold: true, c: "cyanText" }), text(g.X(10.1), g.Y(8.8), "MC", { bold: true, c: "coralText", at: "end" }),
    ];
  },
});
