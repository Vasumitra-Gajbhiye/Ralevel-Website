import { figure } from "../../kit/index.mjs";

export default figure({
  id: "cover-cell-structure",
  use: "cover",
  recipe: "topic cover",
  subject: "Biology 9700, cell structure",
  point: "A cell seen through a magnifying glass on a student's desk.",
  title: "Topic cover for cell structure",
  desc: "A magnifying glass stands over an animal cell. Through the glass, a nucleus and three mitochondria show inside the cell. Two books and a pot of pencils stand beside it on the desk. The title reads: Cell structure, Biology 9700.",
  numbers: { "9700": "syllabus code" },
  size: [1200, 420],
  draw: ({ fill, box, squares, fade, ground, blob, disc, oval, turn, rod, dots, clip, stroke, nucleus, mitochondrion, book, pencilPot, text, tag }) => {
    const x = 716, y = 176, r = 140;
    return [
      fill(box(0, 0, 1200, 420), "cyanTint"), fade(0.35, squares(10, 12, 1190, 330, 32)), ground(0, 1200, 344, { to: 420 }),
      book(966, 344, 176, 40), book(980, 304, 150, 44, "yellow"), pencilPot(1140, 344, 84),
      // The handle goes behind the rim, down to the right, and rests on the desk.
      turn(-52, [x, y], rod(x - 15, y + r, 30, 118, "yellow")),
      disc(x, y, r, "teal"), disc(x, y, r - 15, "paper"),
      clip(oval(x, y, r - 17),
        blob(oval(x - 4, y + 8, 116, 96), "greenTint", { w: 4 }), dots(oval(x - 4, y + 8, 100, 80), { size: 1.8, gap: 15, c: "green" }),
        mitochondrion(x - 56, y + 36, 24, 1), mitochondrion(x + 48, y + 52, -24, 0.95), mitochondrion(x - 58, y - 30, -30, 0.85), nucleus(x + 26, y - 14, 42)),
      stroke(oval(x, y, r - 32, r - 32, 200, 238, 8), { c: "paper", w: 6 }),
      text(56, 160, "Cell\nstructure", { size: 74, bold: true }), tag(176, 306, "Biology 9700", { c: "paper", size: 28 }),
    ];
  },
});
