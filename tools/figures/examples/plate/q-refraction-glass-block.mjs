import { figure } from "../../kit/index.mjs";

// Air to glass, n = 1.52, incidence 50° (both given). Snell: sin r = sin 50° ÷ 1.52 = 0.504, so r = 30.3°, answer 30°.
// The refracted ray is drawn at 20°, on purpose and marked "not to scale", so the picture cannot be measured for the answer.
const P = [320, 150], L = 150, R_DRAWN = 20;

export default figure({
  id: "q-refraction-glass-block",
  use: "question",
  recipe: "ray diagram",
  subject: "Physics 9702, refraction of light",
  point: "Find the angle of refraction in the glass.",
  title: "A ray entering a glass block",
  desc: "A ray of light in air meets the flat top of a glass block at a point on the surface. A dashed normal is drawn there. The incident ray makes an angle with the normal, marked. Inside the glass, the refracted ray bends towards the normal, and its angle with the normal is marked. The picture is not to scale.",
  focus: "the angle of refraction in the glass",
  answer: ["30°", "30"],
  numbers: { "50°": "given in the question", "1.52": "given in the question" },
  size: [640, 322],
  draw: ({ shape, box, guide, ray, angle, text, polar }) => [
    shape(box(90, P[1], 460, 150), "wash"),
    guide([P[0], 36], [P[0], 288]),
    text(P[0] + 10, 52, "normal"),
    ray(polar(P, L, 140), P),
    ray(P, polar(P, L, 270 + R_DRAWN), { head: 0.35 }),
    angle(P, 90, 140, "50°"),
    angle(P, 270, 270 + R_DRAWN, "*r*", { c: "cyan" }),
    text(104, P[1] - 14, "air"), text(104, P[1] + 34, "glass, *n* = 1.52"),
    text(536, P[1] + 136, "not to scale", { at: "end", c: "soft" }),
  ],
});
