import { figure } from "../../kit/index.mjs";

// 20 m/s for 0.60 s while the driver reacts, then a straight line to rest in 4.0 s: 12 + 40 = 52 m.
// Not to scale on purpose: the braking part is squeezed, so measuring the picture can't give the answer.
const v = (t) => (t <= 0.6 ? 20 : (20 * (3.4 - t)) / 2.8);

export default figure({
  id: "q-braking-car",
  use: "question",
  recipe: "graph with areas",
  subject: "Physics 9702, kinematics",
  point: "Find the stopping distance from the area under a velocity–time graph.",
  title: "Velocity against time for a braking car",
  desc: "Velocity against time for a car. The line is level at 20 metres per second until 0.60 seconds, then falls in a straight line to zero. The whole area under the line is shaded. A bracket marks the 4.0 seconds of the straight part. The drawing is not to scale.",
  focus: "the shaded area under the graph",
  answer: ["52 m", "52"],
  numbers: { "20 m s^−1": "given in the question", "0.60 s": "given in the question", "4.0 s": "given in the question" },
  size: [640, 410],
  draw: ({ plot, shade, guide, name, dim, text }) => {
    const g = plot({ x: [0, 4.4], y: [0, 26], at: [100, 84, 480, 240], xName: "time / s", yName: "velocity / m s^−1", xTicks: [[0.6, "0.60"]], yTicks: [[20, "20"]] });
    return [
      g.frame,
      shade(g.area(v, 0, 3.4)),
      guide(g.p(0, 20), g.p(0.6, 20)), guide(g.p(0.6, 20), g.p(0.6, 0)),
      g.line([[0, 20], [0.6, 20], [3.4, 0]]),
      dim(g.p(0.6, 0), g.p(3.4, 0), "4.0 s", { side: -1 }),
      name(g.X(1.6), g.Y(23.4), "reaction", g.p(0.3, 20), { from: "left" }),
      text(g.X(2.9), g.Y(25.2), "not to scale", { c: "soft" }),
      name(g.X(2.9), g.Y(14), "braking", g.p(2.0, 10), { from: "left" }),
    ];
  },
});
