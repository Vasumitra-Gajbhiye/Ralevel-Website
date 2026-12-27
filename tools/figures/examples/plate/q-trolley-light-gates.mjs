import { figure } from "../../kit/index.mjs";

export default figure({
  id: "q-trolley-light-gates",
  use: "question",
  recipe: "practical set-up",
  subject: "Physics 9702, topic 2.1",
  point: "Use the two gate times and the distance between the gates to find the trolley's acceleration.",
  title: "Measuring a trolley's acceleration",
  desc: "A trolley carrying a card rolls down a track raised at one end on a block. Two light gates, A and B, stand along the track a distance s apart. Both are wired to a data logger.",
  focus: "the distance between the gates",
  answer: ["acceleration ="],
  size: [640, 366],
  draw: ({ turn, trolley, shape, box, block, ground, lightGate, name, text, dim, curve, meterBox, stroke, tag }) => {
    const deg = 7, o = [320, 262], at = (d, up = 0) => { const a = (deg * Math.PI) / 180, x = d - 320; return [320 + x * Math.cos(a) + up * Math.sin(a), 262 + x * Math.sin(a) - up * Math.cos(a)]; };
    return [
      ground(14, 626, 334), block(66, 262, 60, 72, "page"),
      curve([at(306, 92), [300, 96], [404, 72], [470, 72]], { w: 1.5 }), curve([at(492, 92), [496, 150], [520, 134], [528, 104]], { w: 1.5 }),
      turn(deg, o, shape(box(50, 262, 548, 13), "page"), lightGate(306, 262), lightGate(492, 262), trolley(168, 262, 104), shape(box(140, 178, 56, 38), "wash")),
      meterBox(534, 104, "ready", { w: 142, h: 84 }),
      dim(at(306, -34), at(492, -34), "*s*", { c: "cyan", size: 28 }),
      name(222, 118, "card", at(186, 74)), text(at(306, 0)[0] - 40, at(306, 0)[1] - 34, "A", { bold: true, size: 27 }), text(at(492, 0)[0] - 40, at(492, 0)[1] - 34, "B", { bold: true, size: 27 }), text(596, 134, "logger", { at: "middle", size: 23 }),
    ];
  },
});
