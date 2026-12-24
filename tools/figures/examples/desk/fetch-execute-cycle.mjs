import { figure } from "../../kit/index.mjs";

export default figure({
  id: "fetch-execute-cycle",
  use: "notes",
  recipe: "cycle",
  subject: "Computer Science 9618, processor fundamentals",
  point: "The processor repeats the same three steps for every instruction: fetch it, decode it, execute it.",
  title: "The fetch–decode–execute cycle",
  desc: "Three boxes in a ring joined by arrows. Fetch copies the next instruction from memory. Decode works out what it means. Execute carries it out, and the arrow leads back to fetch.",
  size: [640, 418],
  draw: ({ card, link, polar, text, disc }) => {
    const c = [320, 228], R = 164, spot = [90, -30, 210].map((a) => polar(c, R, a)), steps = [["fetch", "yellow"], ["decode", "sky"], ["execute", "green"]], what = ["copy it from memory", "work out what it means", "carry it out"];
    const arc = (a, b) => { const m = (a + b) / 2; return [polar(c, R, a), polar(c, R * 1.34, m), polar(c, R, b)]; };
    return [
      disc(...c, 66, "sky", { bare: true }), text(c[0], c[1] - 4, "one\ninstruction", { at: "middle", bold: true }),
      [[58, -8], [-72, -108], [188, 122]].map(([a, b]) => { const [p, m, q] = arc(a, b); return link(p, q, { mid: m }); }),
      steps.map(([s, col], i) => card(...spot[i], 128, 48, s, { c: col, bold: true, size: 26 })),
      text(320, 28, what[0], { at: "middle" }), text(spot[1][0] + 20, spot[1][1] + 56, what[1], { at: "middle" }), text(spot[2][0] - 20, spot[2][1] + 56, what[2], { at: "middle" }),
    ];
  },
});
