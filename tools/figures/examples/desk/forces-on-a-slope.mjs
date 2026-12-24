import { figure } from "../../kit/index.mjs";

export default figure({
  id: "forces-on-a-slope",
  use: "notes",
  recipe: "free-body diagram",
  subject: "Physics 9702, forces",
  point: "Split the weight along and across the slope: W sin θ pulls the crate down, W cos θ balances the normal force.",
  title: "Forces on a crate resting on a slope",
  desc: "A crate rests on a slope at angle theta. Weight W acts straight down, the normal force N acts at right angles to the slope, and friction F acts up the slope. Dashed lines split the weight into W sin theta down the slope and W cos theta into the slope.",
  colours: { coral: "force" },
  size: [640, 420],
  draw: ({ incline, slope, crateOn, ground, arrow, guide, angle, text, polar }) => {
    // Arrow lengths are to scale: W = 150 units, and the parts and reactions follow from θ = 25°.
    const deg = 25, S = incline(40, 330, 610, deg), W = 150, rad = (deg * Math.PI) / 180, c = S.at(270, 26);
    const foot = S.at(270, 0), along = (d) => [-S.u[0] * d, -S.u[1] * d], into = (d) => [-S.n[0] * d, -S.n[1] * d], add = (p, ...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], p);
    const down = W * Math.sin(rad), press = W * Math.cos(rad);
    return [
      slope(S, "sky"), ground(0, 640, 332), crateOn(S, 270, 96, 54, "yellow"),
      guide(c, add(c, along(down)), { c: "ink" }), guide(add(c, along(down)), add(c, along(down), into(press))), guide(c, add(c, into(press)), { c: "ink" }), guide(add(c, into(press)), add(c, along(down), into(press))),
      arrow(c, add(c, [0, W]), "force", { label: "*W*", ink: "ink" }),
      arrow(foot, add(foot, [S.n[0] * (press + 26), S.n[1] * (press + 26)]), "force", { label: "*N*" }),
      arrow(S.at(318, 26), S.at(318 + down + 16, 26), "force", { label: "*F*" }),
      text(...add(c, along(down), [-14, 2]), "*W* sin *θ*", { at: "end", bold: true }),
      text(...add(c, into(press), [18, 6]), "*W* cos *θ*", { bold: true }),
      angle([40, 330], 0, deg, "*θ*", { r: 70, away: 2 }),
    ];
  },
});
