import { figure } from "../../kit/index.mjs";

// 25 cm³ of 0.10 mol dm⁻³ ethanoic acid with 0.10 mol dm⁻³ sodium hydroxide. The end point is at 25 cm³, pH 8.7,
// so phenolphthalein (8.2 to 10.0) works and methyl orange (3.2 to 4.4) doesn't.
export default figure({
  id: "q-titration-curve",
  use: "question",
  recipe: "sketch graph",
  subject: "Chemistry 9701, equilibria",
  point: "Choose a suitable indicator from the pH range of the steep part.",
  title: "Titration curve of a weak acid with a strong alkali",
  desc: "pH against volume of sodium hydroxide added, from 0 to 50 cubic centimetres. The curve starts near pH 3, rises quickly and then slowly, becomes almost vertical at 25 cubic centimetres, and levels off a little above pH 12. The steep part is drawn in cyan.",
  focus: "the steep part of the curve",
  answer: ["phenolphthalein", "8.7"],
  size: [640, 450],
  draw: ({ plot, curves }) => {
    const g = plot({ x: [0, 52], y: [0, 14], at: [84, 62, 510, 304], xName: "volume of NaOH / cm^3", yName: "pH", xTicks: [0, 10, 20, 30, 40, 50], yTicks: [0, 2, 4, 6, 8, 10, 12, 14], grid: [5, 1] });
    const pH = curves.titration({ acid: "weak" });
    return [g.frame, g.curve(pH, { to: 24.6 }), g.curve(pH, { from: 25.4, to: 50 }), g.curve(pH, { from: 24.6, to: 25.4, c: "cyan" })];
  },
});
