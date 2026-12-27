import { parseUnit, type UnitId } from "../practice/units";

export type Finding = { level: "problem" | "warning"; message: string; field?: string };

const FIELDS: Readonly<Record<string, string>> = {
  prompt: "Question",
  graph: "Graph",
  chart: "Graph",
  reveal: "Graph highlight",
  answer: "Answer",
  units: "Units",
  sum: "Sum",
  hint: "Hint",
  right: "Reply to a right answer",
  otherwise: "Reply to any other answer",
  explain: "Link to the notes",
  opening: "Opening question",
  quick: "Quick revision",
};
const LISTS: Readonly<Record<string, string>> = { solution: "Worked solution, step", blocks: "Block", choices: "Choice", slips: "Wrong answer" };

/** What a finding says, after where it is in the editor's own words. */
export function fieldName({ field = "", message }: Pick<Finding, "field" | "message">) {
  const [top, index] = field.split(".");
  const n = Number(index);
  const listed = Object.hasOwn(LISTS, top) && index && Number.isInteger(n);
  const where = listed ? `${LISTS[top]} ${top === "choices" ? "ABCD"[n] : n + 1}` : FIELDS[top];
  return !where || message.includes(where) ? message : `${where}: ${message}`;
}

/** The unit after a shown number, such as `$5.0\ \text{m s}^{-1}$`, when it is one we know. */
export function shownUnit(md: string): UnitId | null {
  const plain = md
    .replace(/\\(?:mathrm|text)\{([^}]*)\}/g, "$1")
    .replace(/\\[ ,;]/g, " ")
    .replace(/\\Omega/g, "Ω")
    .replace(/\\mu/g, "μ")
    .replace(/\^\{?\\circ\}?/g, "°")
    .replace(/\\%/g, "%")
    .replace(/[${}]/g, "")
    .trim();
  const unit = /\d\s*([a-zμµΩ°%][a-zμµΩ0-9 /^⁻¹²³·-]*)\.?$/i.exec(plain);
  return unit ? parseUnit(unit[1]) : null;
}

/** The sentence that asks for something, or the whole prompt when none does. */
export const asking = (prompt: string) =>
  prompt.split(/(?<=[.?!])\s+/).findLast((s) => s.endsWith("?") && /acceleration|furthest|distance|displacement/i.test(s)) ?? prompt;
