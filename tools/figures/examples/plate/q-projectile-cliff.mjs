import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-projectile-cliff",
  use: "question",
  recipe: "motion with vectors",
  subject: "Physics 9702, topic 2.1",
  point: "A ball leaves a cliff horizontally; find how far from the foot of the cliff it lands.",
  title: "A ball thrown from a cliff",
  desc: "A ball leaves the top of a vertical cliff horizontally at 12 metres per second. The cliff is 20 metres high. The ball follows a curved path to level ground, landing a distance d from the foot of the cliff.",
  focus: "the distance to find",
  answer: ["24 m", "24.2 m", "24.2"],
  numbers: { "12 m s^−1": "given in the question", "20 m": "given in the question" },
  size: [640, 432],
  draw: ({ shape, box, hatch, ground, stroke, sample, ball, arrow, dim, guide }) => {
    // To scale: 13 units per metre. The path is y = ½ g (x/u)², so it lands where the working says.
    const k = 15, top = 60, base = top + 20 * k, edge = 178, land = 12 * Math.sqrt(40 / 9.81), P = (x) => [edge + x * k, top - 12 + 0.5 * 9.81 * (x / 12) ** 2 * k * ((20 * k) / (20 * k))];
    const cliff = [[14, top], [edge, top], [edge - 6, top + 70], [edge + 2, top + 130], [edge - 4, top + 200], [edge, base], [14, base]];
    return [
      shape(cliff, "page"), hatch([[edge - 70, top], ...cliff.slice(1, 6), [edge - 40, base]], { gap: 8, angle: -52, w: 0.9 }), ground(edge, 628, base),
      stroke(sample((x) => P(x)[1], 0, land, 40).map(([x]) => P(x)), { w: 2.2, dash: "7 6" }),
      [0.33, 0.66].map((t) => ball(...P(land * t), 11, "page", { ghost: true })), ball(...P(0), 12), ball(...P(land), 12, "page", { ghost: true }),
      arrow([edge + 14, top - 12], [edge + 118, top - 12], "velocity", { label: "12 m s^−1", size: 25 }),
      dim([110, top], [110, base], "20 m"), dim([edge, base + 44], [edge + land * k, base + 44], "*d*", { c: "cyan", size: 28 }),
      guide([edge, base + 14], [edge, base + 52]), guide([edge + land * k, base + 14], [edge + land * k, base + 52]),
    ];
  },
});
