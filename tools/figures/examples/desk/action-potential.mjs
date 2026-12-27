import { figure } from "../../kit/index.mjs";

export default figure({
  id: "action-potential",
  use: "notes",
  recipe: "sketch graph",
  subject: "Biology 9700, control and coordination",
  point: "In an action potential the membrane flips from negative to positive and back within a few milliseconds.",
  title: "An action potential",
  desc: "Potential difference across a neurone's membrane against time. It rests at minus 70 millivolts, rises steeply to about plus 40, falls again to just below its resting value, and returns to rest. The rise is marked sodium ions in, and the fall potassium ions out.",
  colours: { cyan: "potential difference" },
  size: [640, 440],
  draw: ({ plot, curves, guide, name, tag }) => {
    const g = plot({ x: [0, 5], y: [-90, 50], at: [104, 58, 470, 300], xName: "time / ms", yName: "potential difference / mV", xTicks: [1, 2, 3, 4], yTicks: [[-70, "−70"], [0, "0"], [40, "+40"]] });
    const v = curves.actionPotential;
    return [
      g.frame, guide(g.p(0, 0), g.p(5, 0)), guide(g.p(0, -70), g.p(5, -70)),
      g.curve(v),
      name(g.X(0.62), g.Y(22), "Na^+ in", g.p(1.17, v(1.17)), { from: "bottom", c: "yellow" }),
      name(g.X(2.75), g.Y(12), "K^+ out", g.p(1.62, v(1.62)), { from: "left", c: "yellow" }),
      name(g.X(3.9), g.Y(-34), "back to rest", g.p(3.45, v(3.45)), { from: "bottom" }),
    ];
  },
});
