import { figure } from "../../kit/index.mjs";

export default figure({
  id: "enzyme-action",
  use: "notes",
  recipe: "steps in order",
  subject: "Biology 9700, enzymes",
  point: "The substrate fits the active site, reacts there, and leaves the enzyme ready to work again.",
  title: "How an enzyme works",
  desc: "Three steps. A substrate fits into the notch on an enzyme. They join as an enzyme–substrate complex. The substrate splits into two products that leave, and the enzyme is unchanged.",
  size: [640, 300],
  draw: ({ blob, shape, tag, link, name, shift }) => {
    const y = 150;
    // The notch is cut from the same outline as the substrate, so they really fit.
    const enzyme = (x) => blob([[x - 74, y + 6], [x - 68, y - 34], [x - 34, y - 36], [x - 26, y - 34], [x - 26, y - 4], [x, y + 16], [x + 26, y - 4], [x + 26, y - 34], [x + 34, y - 36], [x + 68, y - 34], [x + 74, y + 6], [x + 62, y + 56], [x, y + 72], [x - 62, y + 56], [x - 74, y + 6]], "second", { flush: true });
    const left = [[-23, -48], [-1, -48], [-1, 13], [-23, -4]], right = [[1, -48], [23, -48], [23, -4], [1, 13]], place = (p, x, dy = 0) => shape(shift(p, x, y + dy), "yellow", { flush: true });
    return [
      enzyme(92), shape(shift([[-23, -48], [23, -48], [23, -4], [0, 14], [-23, -4]], 92, y - 68), "yellow", { flush: true }),
      enzyme(322), shape(shift([[-23, -48], [23, -48], [23, -4], [0, 14], [-23, -4]], 322, y), "yellow", { flush: true }),
      enzyme(538), place(left, 514, -66), place(right, 562, -66),
      link([178, y - 10], [238, y - 10]), link([406, y - 10], [456, y - 10]),
      name(226, 76, "substrate", [116, 76], { from: "left", curl: 0 }), name(207, 214, "active\nsite", [98, 170], { from: "left", curl: 0.1 }),
      name(418, 52, "products", [492, 60], { from: "right", curl: 0 }),
      tag(92, 262, "1 fits"), tag(322, 262, "2 reacts"), tag(538, 262, "3 leaves"),
    ];
  },
  numbers: { "1 2 3": "step numbers" },
});
