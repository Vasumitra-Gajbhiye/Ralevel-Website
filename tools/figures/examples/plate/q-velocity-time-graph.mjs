import { figure } from "../../kit/index.mjs";

const v = [[0, 0], [4, 12], [10, 12], [15, 0]];

export default figure({
  id: "q-velocity-time-graph",
  use: "question",
  recipe: "graph with areas",
  subject: "Physics 9702, topic 2.1",
  point: "Find the distance the train travels while its speed is constant.",
  title: "Velocity–time graph for a train",
  desc: "Velocity against time for a train. The line rises from 0 to 12 metres per second in the first 4 seconds, stays at 12 until 10 seconds, then falls in a straight line to 0 at 15 seconds. The part from 4 to 10 seconds is shaded.",
  focus: "the part the question asks about",
  answer: ["72 m", "72"],
  size: [640, 430],
  draw: ({ plot, shade, guide }) => {
    const g = plot({ x: [0, 16], y: [0, 14], at: [86, 60, 510, 300], xName: "time / s", yName: "velocity / m s^−1", xTicks: [0, 4, 10, 15], yTicks: [4, 8, 12], grid: [1, 2] });
    return [g.frame, shade(g.area(() => 12, 4, 10)), guide(g.p(4, 12), g.p(4, 0)), guide(g.p(10, 12), g.p(10, 0)), g.line(v)];
  },
});
