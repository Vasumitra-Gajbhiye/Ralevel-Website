import { figure } from "../../kit/index.mjs";

export default figure({
  id: "question-cover-motion",
  use: "question-cover",
  recipe: "topic cover",
  subject: "Physics 9702, topic 2.1",
  point: "A ball on a slope, drawn at equal times: each gap is longer than the one before.",
  title: "Cover for practice questions on equations of motion",
  desc: "A steel ball rolls down a slope and is drawn at equal time steps, each gap longer than the last. The title reads: Equations of motion, practice questions, 2.1.",
  focus: "the disc behind the slope",
  numbers: { "2.1": "topic number" },
  size: [1200, 420],
  draw: ({ dots, oval, shape, hatch, ground, ball, stroke, text }) => {
    // Distances along the slope go as 0, 1, 4, 9, 16: constant acceleration from rest.
    const A = [560, 96], B = [1130, 330], m = (B[1] - A[1]) / (B[0] - A[0]), a = Math.atan(m), r = 15, face = [A, B, [B[0], 344], [A[0], 344]];
    const on = (k) => { const x = A[0] + 26 + (B[0] - A[0] - 64) * k; return [x + r * Math.sin(a), A[1] + (x - A[0]) * m - r * Math.cos(a)]; };
    return [
      dots(oval(900, 170, 196).filter(([, y]) => y < 338), { gap: 9, size: (x, y) => Math.max(0.4, 0.8 + (x - 720 + (y + 20) * 0.7) / 150) }),
      shape(face, "page", { w: 2.4 }), hatch(face, { gap: 7, angle: (a * 180) / Math.PI }), shape([A, [A[0] + 26, A[1] - 16], [B[0] + 26, B[1] - 16], B], "page"), ground(0, 1200, 344),
      [0, 1 / 16, 4 / 16, 9 / 16, 1].map((k) => ball(...on(k), r)),
      text(56, 150, "Equations\nof motion", { size: 82, bold: true }), stroke([[60, 262], [420, 262]], { w: 1.6 }), text(60, 304, "Practice questions, 2.1", { size: 32 }),
    ];
  },
});
