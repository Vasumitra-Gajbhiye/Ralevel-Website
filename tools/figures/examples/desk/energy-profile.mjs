import { figure } from "../../kit/index.mjs";

// A smooth hill through start, top and end: two half-cosines, so the levels are exact.
const hill = (from, top, to, x0, xt, x1) => (x) => (x <= x0 ? from : x >= x1 ? to : x < xt ? from + ((top - from) * (1 - Math.cos((Math.PI * (x - x0)) / (xt - x0)))) / 2 : to + ((top - to) * (1 + Math.cos((Math.PI * (x - xt)) / (x1 - xt)))) / 2);

export default figure({
  id: "energy-profile",
  use: "notes",
  recipe: "graph with measurements",
  subject: "Chemistry 9701, reaction kinetics",
  point: "A catalyst gives a route with a lower activation energy; the energy change of the reaction stays the same.",
  title: "Energy profile with and without a catalyst",
  desc: "Energy against progress of an exothermic reaction. The products lie lower than the reactants. The dashed route without a catalyst has a high peak; the solid route with a catalyst has a lower peak between the same start and finish.",
  colours: { cyan: "route with a catalyst", coral: "activation energy", indigo: "enthalpy change" },
  size: [640, 440],
  draw: ({ plot, curve, guide, dim, tag, name }) => {
    const g = plot({ x: [0, 10], y: [0, 10], at: [66, 60, 520, 320], xName: "progress of reaction", yName: "energy" });
    const plainRoute = hill(4.6, 9.4, 1.8, 2, 4.9, 7.8), helped = hill(4.6, 7, 1.8, 2, 4.9, 7.8);
    return [
      g.frame,
      guide(g.p(2, 4.6), g.p(9.4, 4.6)), guide(g.p(4.4, 7), g.p(7, 7)),
      g.curve(plainRoute, { c: "ink", w: 3.4, dash: "9 9", from: 2, to: 7.8 }), g.curve(helped),
      dim(g.p(6.7, 4.6), g.p(6.7, 7), "", { c: "coral" }), tag(g.X(8.05), g.Y(5.95), "lower *E*_a", { c: "coralTint" }),
      dim(g.p(9, 4.6), g.p(9, 1.8), "Δ*H*", { c: "indigo", size: 25 }),
      tag(g.X(1.45), g.Y(3.75), "reactants"), tag(g.X(8.4), g.Y(0.95), "products"),
      name(g.X(7.9), g.Y(9.35), "no catalyst", g.p(5.55, 8.9), { curl: 0 }), name(g.X(1.62), g.Y(7.4), "with\ncatalyst", g.p(4.0, 6.45), { c: "cyanTint", from: "right", curl: 0 }),
    ];
  },
});
