import { figure } from "../../kit/index.mjs";

export default figure({
  id: "card-area-front",
  use: "flashcard",
  recipe: "flashcard front and back",
  subject: "Physics 9702, topic 2.1",
  point: "Front of a card: what does the shaded area under a velocity–time line give you?",
  title: "Shaded area under a velocity–time line",
  desc: "A velocity–time graph with a straight line rising from a point above zero. The area under it is shaded and marked with a question mark.",
  answer: ["displacement", "distance"],
  colours: { cyan: "velocity", indigo: "the area asked about" },
  size: [640, 400],
  draw: ({ plot, shade, tag }) => {
    const v = (t) => 2 + 0.6 * t, g = plot({ x: [0, 6], y: [0, 6], at: [80, 62, 500, 272], xName: "time", yName: "velocity", size: 27 });
    return [g.frame, shade(g.area(v, 0, 5)), g.curve(v, { to: 5 }), g.drop(5, v(5), "x"), tag(g.X(2.6), g.Y(1.6), "?", { c: "yellow", size: 44 })];
  },
});
