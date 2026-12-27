import { figure } from "../../kit/index.mjs";

// [from, to, frequency]. The bar's height is the frequency density: frequency ÷ class width.
const classes = [[0, 10, 20], [10, 15, 30], [15, 20, 25], [20, 40, 25]];

export default figure({
  id: "q-journey-histogram",
  use: "question",
  recipe: "graph with areas",
  subject: "Maths 9709, representation of data",
  point: "Find how many students took between 10 and 15 minutes, using the area of that bar.",
  title: "Histogram of journey times to school",
  desc: "Frequency density against time in minutes, as four touching bars of different widths. The bar from 0 to 10 has height 2, the bar from 10 to 15 has height 6, the bar from 15 to 20 has height 5 and the bar from 20 to 40 has height 1.25. The bar from 10 to 15 is shaded.",
  focus: "the bar the question asks about",
  answer: ["30", "30 students"],
  numbers: { "0, 10, 15, 20, 40": "class boundaries, given in the question", "2, 4, 6": "axis scale; the bar heights are frequency ÷ class width: 20 ÷ 10, 30 ÷ 5, 25 ÷ 5, 25 ÷ 20" },
  size: [640, 450],
  draw: ({ plot }) => {
    // Only the class boundaries are numbered on the time axis. The bar asked about is 5 wide and 6 high: 30.
    const g = plot({ x: [0, 43], y: [0, 7], at: [86, 60, 520, 310], xName: "time / minutes", yName: "frequency density", xTicks: [0, 10, 15, 20, 40], yTicks: [2, 4, 6], grid: [5, 1] });
    return [g.frame, classes.map(([a, b, f]) => g.bar(a, b, a === 10 ? "shade" : "page", f / (b - a)))];
  },
});
