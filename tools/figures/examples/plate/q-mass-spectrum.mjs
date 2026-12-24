import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-mass-spectrum",
  use: "question",
  recipe: "bars",
  subject: "Chemistry 9701, atoms, molecules and stoichiometry",
  point: "Use the two peaks to work out the relative atomic mass of chlorine.",
  title: "Mass spectrum of chlorine atoms",
  desc: "Percentage abundance against mass-to-charge ratio. There are two peaks: 75 percent at 35 and 25 percent at 37.",
  focus: "the two peaks",
  answer: ["35.5"],
  size: [640, 436],
  draw: ({ plot, stroke }) => {
    const g = plot({ x: [33, 39], y: [0, 100], at: [96, 60, 490, 292], xName: "*m* / *e*", yName: "abundance / %", xTicks: [34, 35, 36, 37, 38], yTicks: [0, 25, 50, 75, 100], grid: [0, 25] });
    return [g.frame, [[35, 75], [37, 25]].map(([m, h]) => stroke([g.p(m, 0), g.p(m, h)], { c: "cyan", w: 8 }))];
  },
});
