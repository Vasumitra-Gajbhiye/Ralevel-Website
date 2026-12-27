import { figure } from "../../kit/index.mjs";

export default figure({
  id: "cover-equations-of-motion",
  use: "cover",
  recipe: "topic cover",
  subject: "Physics 9702, topic 2.1",
  point: "A toy car speeds up down a ruler while a stopwatch runs: motion you can time.",
  title: "Topic cover for equations of motion",
  desc: "A toy car rolls down a ruler propped on books while a stopwatch runs. The title reads: Equations of motion, Physics 9702, 2.1.",
  colours: { cyan: "velocity" },
  numbers: { "9702": "syllabus code", "2.1": "topic number" },
  size: [1200, 420],
  draw: ({ fill, box, squares, fade, ground, book, incline, shape, stroke, turn, trolley, arrow, blob, oval, disc, polar, text, tag }) => {
    // The ruler is a slope running down to the right, so it is an incline read from its far end.
    const top = [600, 158], end = [1056, 332], deg = (Math.atan2(end[1] - top[1], end[0] - top[0]) * 180) / Math.PI, at = (d, up = 0) => { const a = (deg * Math.PI) / 180; return [top[0] + Math.cos(a) * d + Math.sin(a) * up, top[1] + Math.sin(a) * d - Math.cos(a) * up]; };
    const watch = [1116, 262], car = at(262);
    return [
      fill(box(0, 0, 1200, 420), "cyanTint"), fade(0.35, squares(10, 12, 1190, 330, 32)), ground(0, 1200, 344, { to: 420 }),
      book(590, 344, 170, 40), book(606, 304, 150, 44, "yellow"), book(596, 260, 150, 44, "paper"),
      shape([at(0), at(488), at(488, -14), at(0, -14)], "yellow"), Array.from({ length: 24 }, (_, i) => stroke([at(12 + i * 20), at(12 + i * 20, i % 5 ? -6 : -11)], { w: 2, amp: 0 })),
      turn(deg, car, trolley(car[0], car[1], 150, "coralTint"), shape([[car[0] - 48, car[1] - 46], [car[0] - 30, car[1] - 78], [car[0] + 22, car[1] - 78], [car[0] + 44, car[1] - 46]], "paper", { flush: true })),
      [30, 52, 74].map((up, i) => stroke([at(150 - i * 6, up), at(176 - i * 6, up)], { w: 3.4 })),
      arrow(at(356, 44), at(456, 44), "velocity", { label: "*v*", at: "mid", side: -1, size: 40, ink: "ink" }),
      blob(oval(...watch, 52), "paper", { w: 4 }), shape(box(watch[0] - 10, 188, 20, 20), "coralTint", { flush: true }),
      Array.from({ length: 8 }, (_, i) => stroke([polar(watch, 44, i * 45), polar(watch, 37, i * 45)], { w: 2.6, amp: 0 })), stroke([watch, polar(watch, 35, 52)], { w: 5, amp: 0 }), disc(...watch, 6, "ink", { bare: true }),
      text(56, 160, "Equations\nof motion", { size: 74, bold: true }), tag(176, 306, "Physics 9702 · 2.1", { c: "paper", size: 28 }),
    ];
  },
});
