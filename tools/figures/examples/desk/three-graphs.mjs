import { figure } from "../../kit/index.mjs";

// One ride: 2 m s⁻² for 2 s, a steady 4 m s⁻¹ for 2 s, then −2 m s⁻² for 2 s.
const s = (t) => (t <= 2 ? t * t : t <= 4 ? 4 + 4 * (t - 2) : 12 + 4 * (t - 4) - (t - 4) ** 2);
const speed = [[0, 0], [2, 4], [4, 4], [6, 0]];

export default figure({
  id: "three-graphs",
  use: "notes",
  recipe: "linked graphs",
  subject: "Physics 9702, topic 2.1",
  point: "Each graph is the gradient of the one above it, and the area gives you back the one above.",
  title: "Three graphs of one ride",
  desc: "Displacement, velocity and acceleration against time, one above the other. For 2 seconds the bike speeds up at 2 metres per second squared, for 2 seconds it holds 4 metres per second, and for 2 seconds it slows to a stop after 16 metres.",
  colours: { indigo: "displacement", cyan: "velocity", coral: "acceleration" },
  numbers: { "16 m": "area under the velocity graph: 4 + 8 + 4" },
  size: [640, 650],
  draw: ({ plot, shade, guide, tag, text }) => {
    const x = [0, 6], at = (top) => [92, top, 500, 122], times = [0, 2, 4, 6];
    const S = plot({ x, y: [0, 18], at: at(78), grid: [0.5, 4.5], yTicks: [0, 16] });
    const V = plot({ x, y: [0, 5], at: at(262), grid: [0.5, 1.25], yTicks: [0, 4] });
    const A = plot({ x, y: [-2.6, 2.6], at: at(446), grid: [0.5, 1.3], yTicks: [[-2, "−2"], 0, 2], crossAt: 0 });
    return [
      S.frame, V.frame, A.frame,
      shade(speed.map(([a, b]) => V.p(a, b))),
      [2, 4].map((t) => guide([S.X(t), 60], [S.X(t), A.bottom + 8])),
      [[1, "speeds up"], [3, "steady"], [5, "slows down"]].map(([t, n]) => tag(S.X(t), 30, n, { size: 21 })),
      S.curve(s, { c: "indigo" }), V.line(speed, { c: "cyan" }),
      A.line([[0, 2], [2, 2]], { c: "coral" }), A.line([[2, 0], [4, 0]], { c: "coral" }), A.line([[4, -2], [6, -2]], { c: "coral" }),
      tag(S.X(1.16), S.Y(14), "displacement", { c: "indigoTint" }),
      tag(V.X(5.3), V.Y(4.3), "velocity", { c: "cyanTint" }), tag(V.X(3), V.Y(1.9), "area = 16 m", { c: "paper" }),
      tag(A.X(1.05), A.Y(-1.5), "acceleration", { c: "coralTint" }),
      times.map((t) => text(A.X(t), A.bottom + 32, String(t), { at: "middle", size: 22, as: "tick" })),
      text(A.X(5), A.bottom + 58, "time / s", { at: "middle", bold: true }),
    ];
  },
});
