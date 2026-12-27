import { figure } from "../../kit/index.mjs";

export default figure({
  id: "area-under-graph",
  use: "notes",
  recipe: "graph with areas",
  subject: "Physics 9702, topic 2.1",
  point: "The displacement is the area under the line: a rectangle ut plus a triangle ½at².",
  title: "Area under a velocity–time line",
  desc: "Velocity rises in a straight line from u to v in time t. The area under it is split into a rectangle, u t, and a triangle, half a t squared. The gradient of the line is the acceleration.",
  colours: { cyan: "velocity", indigo: "displacement", coral: "acceleration" },
  size: [640, 420],
  draw: ({ plot, shade, guide, tag, name, stroke, text }) => {
    const u = 2, v = 5, t = 5, line = (x) => u + ((v - u) * x) / t;
    const g = plot({
      x: [0, 6], y: [0, 6], at: [92, 58, 470, 284], xName: "time", yName: "velocity", grid: [0.4, 0.66],
      xTicks: [[t, "*t*"]], yTicks: [[0, "0"], [u, "*u*"], [v, "*v*"]], size: 24,
    });
    const rectangle = g.area(() => u, 0, t), triangle = [g.p(0, u), g.p(t, v), g.p(t, u)];
    return [
      g.frame,
      shade(rectangle), shade(triangle, { second: true }),
      guide(g.p(0, u), g.p(t, u), { c: "ink" }), guide(g.p(t, v), g.p(t, 0), { c: "ink" }),
      g.curve(line, { to: t }), g.dot(0, u), g.dot(t, v),
      tag(g.X(2.5), g.Y(1), "area = *ut*", { c: "paper" }), tag(g.X(3.85), g.Y(2.85), "½*at*^2", { c: "paper" }),
      name(g.X(1.75), g.Y(5.15), "gradient = *a*", g.p(2.6, line(2.6)), { c: "coralTint", from: "bottom" }),
      // The rise is a·t, so its bracket runs exactly from u to v.
      stroke([[g.X(t) + 14, g.Y(v)], [g.X(t) + 26, g.Y(v)], [g.X(t) + 26, g.Y(u)], [g.X(t) + 14, g.Y(u)]], { c: "coral", w: 3.4 }),
      text(g.X(t) + 38, g.Y(3.5) + 9, "*at*", { bold: true, c: "coralText", size: 27 }),
    ];
  },
});
