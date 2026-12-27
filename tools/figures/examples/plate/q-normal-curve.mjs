import { figure } from "../../kit/index.mjs";

const pdf = (z) => Math.exp((-z * z) / 2);

export default figure({
  id: "q-normal-curve",
  use: "question",
  recipe: "graph with areas",
  subject: "Maths 9709, the normal distribution",
  point: "Find the probability that a bag has a mass of more than 506 g.",
  title: "A normal distribution of masses",
  desc: "A bell-shaped curve centred on 500 grams. The area to the right of 506 grams is shaded.",
  focus: "the probability to find",
  answer: ["0.0668", "0.067"],
  numbers: { "500": "given: the mean", "506": "given in the question" },
  size: [640, 380],
  draw: ({ plot, shade, guide }) => {
    // Standard deviation 4 g, so 506 is 1.5 standard deviations above the mean.
    const f = (x) => pdf((x - 500) / 4), g = plot({ x: [486, 514], y: [0, 1.08], at: [54, 40, 530, 254], xName: "mass / g", xTicks: [500, 506] });
    return [shade(g.area(f, 506, 513.5)), guide(g.p(500, 1), g.p(500, 0)), guide(g.p(506, f(506)), g.p(506, 0), { c: "ink" }), g.frame, g.curve(f, { from: 486.5, to: 513.5 })];
  },
});
