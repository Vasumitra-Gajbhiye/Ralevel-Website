import { figure } from "../../kit/index.mjs";

const supply = (q) => 1.4 + 0.72 * q, d1 = (q) => 7.4 - 0.72 * q, d2 = (q) => 9.6 - 0.72 * q, meet = (k) => (k - 1.4) / 1.44;

export default figure({
  id: "demand-shift",
  use: "notes",
  recipe: "economics diagram",
  subject: "Economics 9708, price system",
  point: "When demand rises, both the price and the quantity sold go up.",
  title: "A rise in demand",
  desc: "Price against quantity. Supply slopes up. Demand slopes down and shifts right from D1 to D2. The crossing point moves up and to the right, from P1 and Q1 to P2 and Q2.",
  colours: { cyan: "demand", indigo: "supply", coral: "the change" },
  size: [640, 452],
  draw: ({ plot, guide, arrow, text }) => {
    const q1 = meet(7.4), q2 = meet(9.6);
    const g = plot({ x: [0, 9], y: [0, 9], at: [78, 58, 500, 308], xName: "quantity", yName: "price", xTicks: [[q1, "*Q*_1"], [q2, "*Q*_2"]], yTicks: [[supply(q1), "*P*_1"], [supply(q2), "*P*_2"]], size: 24 });
    const end = (fn, x, s, c) => text(g.X(x) + 12, g.Y(fn(x)) + 8, s, { bold: true, size: 26, c });
    return [
      g.frame, g.drop(q1, supply(q1)), g.drop(q2, supply(q2)),
      g.curve(supply, { c: "indigo", from: 0.6, to: 8.6 }), g.curve(d1, { from: 0.6, to: 7.6 }), g.curve(d2, { from: 1.4, to: 8.4 }),
      g.dot(q1, supply(q1), { c: "ink" }), g.dot(q2, supply(q2), { c: "ink" }),
      arrow(g.p(6.35, d1(6.35)), g.p(8.02, d1(6.35)), "change"),
      end(supply, 8.6, "*S*", "indigoText"), end(d1, 7.6, "*D*_1", "cyanText"), end(d2, 8.4, "*D*_2", "cyanText"),
    ];
  },
});
