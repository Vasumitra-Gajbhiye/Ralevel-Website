import { figure } from "../../kit/index.mjs";

export default figure({
  id: "projectile",
  use: "notes",
  recipe: "motion with vectors",
  subject: "Physics 9702, topic 2.1",
  point: "The horizontal part of the velocity never changes; only the vertical part does.",
  title: "The path of something launched at an angle",
  desc: "A symmetrical curved path over level ground, with the ball drawn at equal time steps. At launch the velocity u is split into u cos theta across and u sin theta up. At the top only u cos theta is left, and it is the same length as at launch.",
  colours: { cyan: "velocity and its parts", indigo: "displacement" },
  size: [640, 356],
  draw: ({ flight, ground, stroke, guide, ball, arrow, angle, tag, text, dim, pencilPot }) => {
    // The path is computed: 55° launch over level ground. Arrow lengths use one scale, 128 units for u.
    const y0 = 254, F = flight(92, y0 - 14, 400), a = F.at(0), top = F.at(0.5), u = 128;
    const across = F.ux * u, up = F.uy * u;
    return [
      ground(0, 640, y0, { to: 356 }),
      pencilPot(576, y0),
      stroke(F.path, { w: 2.6, dash: "2 10", amp: 0.3 }),
      guide(top, [top[0], y0 - 4]),
      [1, 2, 3, 5, 6, 7].map((i) => ball(...F.at(i / 8), 12, "card", { ghost: true })),
      // The parts are dashed off the same corner points as the arrows, so they must meet.
      guide([a[0] + across, a[1]], [a[0] + across, a[1] - up]), guide([a[0], a[1] - up], [a[0] + across, a[1] - up]),
      arrow(a, [a[0], a[1] - up], "velocity", { weight: "part" }),
      arrow(a, [a[0] + across, a[1]], "velocity", { weight: "part" }),
      arrow(a, [a[0] + across, a[1] - up], "velocity", { label: "*u*", at: "mid", side: -1, away: 2 }),
      angle(a, 0, 55, "*θ*"),
      ball(...a, 14, "card"), ball(...top, 14, "card"), ball(...F.at(1), 14, "card"),
      arrow([top[0] + 14, top[1]], [top[0] + 14 + across, top[1]], "velocity", { weight: "part" }),
      tag(70, 92, "*u* sin *θ*", { c: "cyanTint" }), tag(200, 280, "*u* cos *θ*", { c: "cyanTint" }), tag(top[0] + 66, top[1] - 34, "*u* cos *θ*", { c: "cyanTint" }),
      text(top[0] + 12, 180, "greatest\nheight"),
      dim([92, 326], [492, 326], "range", { c: "indigo" }),
    ];
  },
});
