import { figure } from "../../kit/index.mjs";

export default figure({
  id: "boltzmann-distribution",
  use: "notes",
  recipe: "sketch graph",
  subject: "Chemistry 9701, reaction kinetics",
  point: "When a gas is hotter, many more of its molecules have at least the activation energy.",
  title: "The Boltzmann distribution at two temperatures",
  desc: "Number of molecules against energy at two temperatures. Both curves start at the origin, rise to a peak and tail off. The hotter curve has a lower peak, further to the right, and a higher tail. The area beyond the activation energy is shaded, and is larger for the hotter curve.",
  colours: { cyan: "the cooler gas", coral: "the hotter gas", indigo: "molecules with enough energy" },
  size: [640, 420],
  draw: ({ plot, curves, shade, guide, name, tag, text }) => {
    const g = plot({ x: [0, 10], y: [0, 10], at: [84, 58, 500, 292], xName: "energy", yName: "number of molecules" });
    const cool = curves.boltzmann(2.2), hot = curves.boltzmann(3), Ea = 5.6;
    return [
      shade(g.area(hot, Ea, 10)), shade(g.area(cool, Ea, 10), { second: true }),
      g.frame, guide(g.p(Ea, 0), g.p(Ea, 5.8)),
      g.curve(cool), g.curve(hot, { c: "coral" }),
      text(g.X(Ea), g.Y(6.1), "*E*_a", { at: "middle", bold: true }),
      name(g.X(3.4), g.Y(9.1), "cooler", g.p(1.7, cool(1.7)), { c: "cyanTint", from: "left" }),
      name(g.X(4.5), g.Y(7.6), "hotter", g.p(2.9, hot(2.9)), { c: "coralTint", from: "left" }),
      name(g.X(8.4), g.Y(5.2), "enough energy\nto react", g.p(6.6, 1.2), { c: "indigoTint", from: "bottom" }),
    ];
  },
});
