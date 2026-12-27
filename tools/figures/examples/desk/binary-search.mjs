import { figure } from "../../kit/index.mjs";

const list = [3, 8, 12, 19, 27, 34, 41, 56], rounds = [{ lo: 0, hi: 7 }, { lo: 4, hi: 7 }, { lo: 4, hi: 4 }];

export default figure({
  id: "binary-search",
  use: "notes",
  recipe: "steps in order",
  subject: "Computer Science 9618, searching",
  point: "Each look at the middle item throws away half the list, so 27 is found in three looks.",
  title: "Binary search for 27",
  desc: "The sorted list 3, 8, 12, 19, 27, 34, 41, 56 drawn three times. Look 1 checks 19: too small, so the left half goes. Look 2 checks 34: too big, so the right side goes. Look 3 checks 27: found.",
  colours: { coral: "the item being checked" },
  numbers: { "3 8 12 19 27 34 41 56": "chosen: a sorted list of eight", "1 2 3": "look numbers" },
  size: [640, 382],
  draw: ({ card, fade, text, stroke, box }) => {
    const X = (i) => 152 + i * 58, words = ["too small", "too big", "found"];
    return rounds.map(({ lo, hi }, r) => {
      const y = 62 + r * 122, mid = Math.floor((lo + hi) / 2);
      return [
        text(26, y + 8, `look ${r + 1}`, { bold: true }),
        list.map((n, i) => { const on = i >= lo && i <= hi, c = card(X(i), y, 54, 50, String(n), { c: i === mid ? "coralTint" : "paper", bold: i === mid, flush: true, size: 25 }); return on ? c : fade(0.28, c); }),
        stroke([[X(mid) - 25, y + 34], [X(mid) + 25, y + 34]], { c: "coral", w: 5 }), text(X(mid), y + 62, words[r], { at: "middle", bold: true, c: "coralText" }),
      ];
    });
  },
});
