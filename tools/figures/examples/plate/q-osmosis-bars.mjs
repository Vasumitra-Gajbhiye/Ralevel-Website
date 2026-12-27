import { figure } from "../../kit/index.mjs";

const data = [[0, 14, 2], [0.2, 6, 1.6], [0.4, -3, 1.4], [0.6, -9, 1.8], [0.8, -13, 2.2]];

export default figure({
  id: "q-osmosis-bars",
  use: "question",
  recipe: "bars",
  subject: "Biology 9700, movement into and out of cells",
  point: "Estimate the sucrose concentration at which the potato would not change mass.",
  title: "Change in mass of potato in sucrose solution",
  desc: "Bars of percentage change in mass for five sucrose concentrations: plus 14 at 0, plus 6 at 0.2, minus 3 at 0.4, minus 9 at 0.6 and minus 13 at 0.8 moles per cubic decimetre. Each bar has a small error bar.",
  focus: "nothing",
  answer: ["0.33"],
  size: [640, 460],
  draw: ({ plot, stroke, text, hatch, box }) => {
    const g = plot({ x: [-0.12, 0.92], y: [-18, 18], at: [92, 60, 500, 322], crossAt: 0, yName: "change in mass / %", yTicks: [[-15, "−15"], [-10, "−10"], [-5, "−5"], 0, 5, 10, 15], grid: [0, 5] });
    return [
      g.frame,
      data.map(([c, m, e]) => { const b = box(g.X(c - 0.055), Math.min(g.Y(m), g.Y(0)), g.X(0.11) - g.X(0), Math.abs(g.Y(m) - g.Y(0))); return [g.bar(c - 0.055, c + 0.055, "page", m), hatch(b, { gap: 7, w: 0.9 })]; }),
      data.map(([c, m, e]) => [stroke([g.p(c, m - e), g.p(c, m + e)], { w: 1.8 }), [m - e, m + e].map((v) => stroke([[g.X(c) - 7, g.Y(v)], [g.X(c) + 7, g.Y(v)]], { w: 1.8 }))]),
      data.map(([c]) => text(g.X(c), g.bottom + 26, String(c), { at: "middle", as: "tick", size: 23 })), text(592, g.bottom + 58, "sucrose / mol dm^−3", { at: "end" }),
    ];
  },
});
