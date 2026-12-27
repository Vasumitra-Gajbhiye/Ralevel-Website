import { figure } from "../../kit/index.mjs";

// Glass n = 1.5 to air. Critical angle = asin(1 / 1.5) = 41.8°. At 30° the ray leaves at asin(1.5 sin 30°) = 48.6°.
const RAD = Math.PI / 180, N = 1.5, Y = 206, L = 146;

export default figure({
  id: "total-internal-reflection",
  use: "notes",
  recipe: "ray diagram",
  subject: "Physics, waves and optics",
  point: "Light in glass is totally reflected only when its angle of incidence is bigger than the critical angle.",
  title: "Total internal reflection",
  desc: "Two rays in glass meet the flat surface with air. At 30 degrees to the normal, most light leaves at 49 degrees, further from the normal, and a little reflects. At 60 degrees, all of it reflects back into the glass at 60 degrees.",
  colours: { cyan: "light" },
  numbers: {
    "1.5": "refractive index chosen for ordinary glass",
    "42°": "asin(1 ÷ 1.5) = 41.8°",
    "30°": "chosen, below the critical angle",
    "49°": "asin(1.5 × sin 30°) = 48.6°",
    "60°": "chosen, above the critical angle; reflection angle equals incidence",
  },
  size: [640, 420],
  draw: ({ fill, box, line, guide, ray, angle, name, tag, text, polar, lerp }) => {
    const panel = (cx, i) => {
      const P = [cx, Y], out = N * Math.sin(i * RAD) < 1, r = out ? Math.asin(N * Math.sin(i * RAD)) / RAD : 0;
      return [
        guide([cx, Y - 112], [cx, Y + 118]),
        ray(polar(P, L, 270 - i), P), ray(P, polar(P, L, 270 + i), { weight: out ? "part" : "main" }), out ? ray(P, polar(P, L, 90 - r)) : "",
        angle(P, 270 - i, 270, `${i}°`), out ? angle(P, 90 - r, 90, `${Math.round(r)}°`) : angle(P, 270, 270 + i, `${i}°`),
      ];
    };
    return [
      fill(box(12, Y, 616, 152), "cyanTint"),
      line([[12, Y], [628, Y]]),
      panel(146, 30), panel(500, 60),
      name(288, 250, "weak\nreflection", lerp([146, Y], polar([146, Y], L, 300), 0.7), { c: "paper", from: "left" }),
      text(20, Y - 14, "air"), text(316, Y + 142, "glass, *n* = 1.5", { at: "middle" }),
      tag(320, 34, "critical angle *c* = 42°"),
      tag(146, 390, "smaller than *c*"), tag(500, 390, "bigger than *c*"),
    ];
  },
});
