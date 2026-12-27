import { figure } from "../../kit/index.mjs";

export default figure({
  id: "arrows-and-icons",
  use: "notes",
  recipe: "key",
  subject: "All subjects",
  point: "Each quantity has its own arrow shape, so it can be told apart without colour.",
  title: "Arrow and icon key",
  desc: "Three arrows: displacement starts with a dot, velocity has one head, acceleration has two heads. Four icons: key idea, worked example, exam tip and common slip.",
  colours: { indigo: "displacement", cyan: "velocity", coral: "acceleration" },
  size: [640, 392],
  draw: ({ arrow, tag, text, guide, icons }) => [
    [["displacement", "indigoTint", "starts with a dot"], ["velocity", "cyanTint", "one head"], ["acceleration", "coralTint", "two heads"]].map(([q, c, how], i) => [
      arrow([42, 40 + i * 62], [218, 40 + i * 62], q), tag(328, 40 + i * 62, q, { c }), text(434, 48 + i * 62, how, { size: 22 }),
    ]),
    guide([30, 216], [610, 216]),
    [["idea", "key idea"], ["worked", "worked\nexample"], ["tip", "exam tip"], ["slip", "common\nslip"]].map(([k, s], i) => [icons[k](100 + i * 146, 272), text(100 + i * 146, 340, s, { at: "middle", bold: true })]),
  ],
});
