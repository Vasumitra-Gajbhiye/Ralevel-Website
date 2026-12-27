import { figure } from "../../kit/index.mjs";

export default figure({
  id: "cell-membrane",
  use: "notes",
  recipe: "labelled structure",
  subject: "Biology 9700, cell membranes",
  point: "Small molecules slip between the phospholipids; charged ones need a protein to let them through.",
  title: "Crossing the cell membrane",
  desc: "Two rows of phospholipids with their heads facing out and tails facing in. An oxygen molecule passes straight between them. A sodium ion passes through a channel protein that spans both rows.",
  colours: { coral: "particles crossing" },
  size: [640, 420],
  draw: ({ bilayer, blob, roundBox, arrow, name, tag, disc, text, shape, box, fill }) => {
    const y = 214;
    return [
      fill(box(0, y + 62, 640, 144), "greenTint"),
      bilayer(16, 624, y, { gaps: [[370, 462]] }),
      blob(roundBox(368, y - 78, 36, 156, 17), "second", { flush: true }), blob(roundBox(428, y - 78, 36, 156, 17), "second", { flush: true }),
      // Oxygen slips between two molecules; sodium goes through the channel.
      disc(150, 66, 11, "coralTint"), disc(168, 66, 11, "coralTint"), arrow([160, 88], [160, 330], "change"),
      disc(416, 66, 13, "coralTint"), arrow([416, 90], [416, 330], "change"),
      tag(86, 46, "oxygen"), tag(506, 34, "sodium ion"),
      name(552, 96, "channel\nprotein", [462, 160], { from: "bottom", c: "second" }), name(284, 96, "phospholipid", [268, 160], { from: "bottom" }),
      text(20, 396, "inside the cell", { bold: true }), text(20, 128, "outside", { bold: true }),
    ];
  },
});
