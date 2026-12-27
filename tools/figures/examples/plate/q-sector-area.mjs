import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-sector-area",
  use: "question",
  recipe: "geometry",
  subject: "Maths 9709, circular measure",
  point: "Find the area of the shaded segment.",
  title: "A sector of a circle with a chord",
  desc: "A sector OAB of a circle, centre O and radius 8 centimetres, with an angle of 1.2 radians at O. The chord AB is drawn, and the segment between the chord and the arc is shaded.",
  focus: "the area to find",
  answer: ["8.58", "8.6"],
  numbers: { "8 cm": "given in the question", "1.2 rad": "given in the question" },
  size: [640, 394],
  draw: ({ polar, stroke, shade, angle, text, lerp, disc }) => {
    // The angle is drawn true: 1.2 rad = 68.75°, centred on the vertical.
    const O = [320, 356], R = 326, half = (1.2 * 180) / Math.PI / 2, A = polar(O, R, 90 + half), B = polar(O, R, 90 - half), arc = Array.from({ length: 41 }, (_, i) => polar(O, R, 90 + half - (i * 2 * half) / 40));
    const m = lerp(O, B, 0.55);
    return [
      shade(arc), stroke([O, A, ...arc, B, O], { w: 2.4 }), stroke([A, B], { w: 2.4 }),
      angle(O, 90 - half, 90 + half, "1.2 rad", { r: 58, away: 8 }), text(m[0] + 18, m[1] + 14, "8 cm"), disc(...O, 4, "ink", { bare: true }),
      text(O[0] + 16, O[1] + 14, "O", { bold: true, size: 28 }), text(A[0] - 14, A[1] + 14, "A", { bold: true, size: 28, at: "end" }), text(B[0] + 14, B[1] + 14, "B", { bold: true, size: 28 }),
    ];
  },
});
