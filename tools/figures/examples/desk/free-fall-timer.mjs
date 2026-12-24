import { figure } from "../../kit/index.mjs";

export default figure({
  id: "free-fall-timer",
  use: "notes",
  recipe: "practical set-up",
  subject: "Physics 9702, topic 2.1",
  point: "The timer starts when the magnet lets go and stops when the ball opens the trapdoor, so it times the fall through h.",
  title: "Free-fall apparatus",
  desc: "An electromagnet on a clamp stand holds a steel ball a height h above a trapdoor. Both are wired to a timer. The ball falls with acceleration g.",
  colours: { indigo: "displacement", coral: "acceleration" },
  numbers: { "0.452 s": "chosen: a fall of 1.00 m takes 0.452 s when g is 9.81" },
  size: [640, 470],
  draw: ({ stand, rod, stroke, ball, shape, box, spin, disc, arrow, guide, dim, meterBox, name, tag, curve }) => {
    const x = 236, start = 142, stop = 386;
    return [
      curve([[260, 66], [400, 44], [482, 90], [500, 196]], { w: 2.6 }), curve([[286, 404], [410, 430], [500, 396], [506, 296]], { w: 2.6 }),
      stand(86, 452, 24, 74, x), rod(x - 28, 46, 56, 64, "plain"),
      [60, 72, 84, 96].map((y) => stroke([[x - 28, y + 3], [x + 28, y - 3]], { w: 3.4, amp: 0.3 })),
      stroke([[x, start + 6], [x, stop - 4]], { w: 2.4, dash: "3 10" }),
      [176, 238, 318].map((y) => ball(x, y, 14, "metal", { ghost: true })), ball(x, start - 15, 17),
      shape(spin(box(x - 54, stop, 108, 13), 0, x, stop), "second"), disc(x - 48, stop + 7, 5, "ink", { bare: true }),
      shape([[x - 38, stop + 18], [x + 38, stop + 18], [x + 30, stop + 56], [x - 30, stop + 56]], "plain"),
      guide([140, start + 2], [x - 20, start + 2]), guide([140, stop], [x - 58, stop]),
      dim([152, start + 2], [152, stop], "*h*", { c: "indigo", size: 27 }),
      arrow([x + 40, 196], [x + 40, 292], "acceleration", { label: "*g*", at: "mid", side: -1 }),
      meterBox(506, 300, "0.452 s", { w: 160, h: 104 }),
      name(392, 24, "electromagnet", [x + 30, 58], { from: "left" }), name(388, 136, "steel ball", [x + 20, start - 18]),
      name(392, 360, "trapdoor", [x + 56, stop + 6]), tag(562, 330, "timer"),
    ];
  },
});
