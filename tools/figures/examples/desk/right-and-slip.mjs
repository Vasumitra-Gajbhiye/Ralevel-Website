import { figure } from "../../kit/index.mjs";

export default figure({
  id: "right-and-slip",
  use: "notes",
  recipe: "right and slip",
  subject: "Physics 9702, forces",
  point: "A thrown ball has only its weight acting on it; there is no force pushing it along.",
  title: "Forces on a ball in flight",
  desc: "Two drawings of a ball in the air, ignoring air resistance. On the left, marked right, the only arrow is the weight, straight down. On the right, marked slip, there is an extra arrow pointing forwards called force of throw.",
  colours: { coral: "force" },
  size: [640, 350],
  draw: ({ flight, stroke, ball, arrow, tag, guide, fade, verdict, text }) => {
    const half = (x, good) => {
      const F = flight(x + 30, 236, 216, 58), p = F.at(0.36);
      return [
        stroke(F.path, { w: 2.6, dash: "2 10", amp: 0.3 }), [0, 1].map((k) => ball(...F.at(k), 12, "card", { ghost: true })), ball(...p, 15, "card"),
        arrow([p[0], p[1] + 16], [p[0], p[1] + 88], "force", { label: "weight", size: 23 }),
        good ? "" : [arrow([p[0] + 15, p[1] - 10], [p[0] + 76, p[1] - 50], "force"), text(p[0] + 72, p[1] - 98, "force of\nthrow", { size: 23 })],
        verdict(x + 74, 306, good), tag(x + 158, 306, good ? "right" : "slip", { c: good ? "sky" : "coralTint", size: 26 }),
      ];
    };
    return [half(14, true), guide([318, 20], [318, 330]), half(334, false)];
  },
});
