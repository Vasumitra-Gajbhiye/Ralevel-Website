import { figure } from "../../kit/index.mjs";

const s = (q) => 1.2 + 0.8 * q, st = (q) => 3.2 + 0.8 * q, d = (q) => 9.2 - 0.8 * q, qe = 5, qt = 3.75;

export default figure({
  id: "q-tax-areas",
  use: "question",
  recipe: "economics diagram",
  subject: "Economics 9708, government microeconomic intervention",
  point: "Say which area shows the tax revenue collected by the government.",
  title: "The effect of a tax on a market",
  desc: "Demand D slopes down. Supply S slopes up, and S with tax lies above it. With the tax, the price rises from P1 to P2 and the quantity falls from Q1 to Q2. Four areas are marked: W above P2, X between P2 and P1, Y between P1 and the price sellers keep, and Z the triangle to the right of Q2.",
  focus: "the supply line after the tax",
  answer: ["tax revenue", "revenue"],
  size: [640, 450],
  draw: ({ plot, guide, text, name }) => {
    const g = plot({ x: [0, 9], y: [0, 10], at: [84, 58, 480, 318], xName: "quantity", yName: "price", xTicks: [[qt, "*Q*_2"], [qe, "*Q*_1"]], yTicks: [[s(qt), "*P*_3"], [s(qe), "*P*_1"], [st(qt), "*P*_2"]] });
    const end = (fn, x, t, c) => text(g.X(x) + 12, g.Y(fn(x)) + 8, t, { bold: true, size: 27, c });
    return [
      g.frame, guide(g.p(0, st(qt)), g.p(qt, st(qt))), guide(g.p(0, s(qe)), g.p(qe, s(qe))), guide(g.p(0, s(qt)), g.p(qt, s(qt))), guide(g.p(qt, st(qt)), g.p(qt, 0)), guide(g.p(qe, s(qe)), g.p(qe, 0)),
      g.curve(s, { to: 8 }), g.curve(d, { to: 8.4 }), g.curve(st, { to: 6.9, c: "cyan" }),
      end(s, 8, "*S*"), end(d, 8.4, "*D*"), end(st, 6.9, "*S* with tax", "cyanText"),
      [["W", 0.9, 7.2], ["X", 0.9, 5.72], ["Y", 0.8, 4.72]].map(([k, q, p]) => text(g.X(q), g.Y(p) + 8, k, { at: "middle", bold: true, size: 24 })), name(g.X(5.2), g.Y(8.6), "Z", g.p(4.15, 5.45), { bold: true, from: "bottom" }),
    ];
  },
});
