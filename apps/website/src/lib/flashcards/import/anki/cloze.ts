// Anki makes one card per blank number, showing the other numbers' text. Our
// cards hide every blank at once, so a note becomes one card per number.
// Follows the rules in Anki's rslib/src/cloze.rs.

type Blank = {
  numbers: number[];
  hint: string;
  nodes: Node[];
  formula: number | null;
};
type Node = string | Blank;

const OPEN = /\{\{c([\d,]+)::/y;

export const hasAnkiBlank = (html: string) => /\{\{c[\d,]+::/.test(html);
export const isImageOcclusion = (html: string) => /\{\{c[\d,]+::image-occlusion:/.test(html);

function parse(html: string): Node[] {
  const root: Node[] = [];
  const open: Blank[] = [];
  let text = "";
  // A }} inside a formula doesn't close a blank opened outside it.
  let formula: { id: number; close: string } | null = null;
  let formulas = 0;

  const flush = () => {
    if (!text) return;
    const blank = open.at(-1);
    let value = text;
    text = "";
    if (blank) {
      const at = value.indexOf("::");
      if (at >= 0) {
        blank.hint = value.slice(at + 2);
        value = value.slice(0, at);
      }
    }
    if (value) (blank?.nodes ?? root).push(value);
  };

  for (let i = 0; i < html.length;) {
    OPEN.lastIndex = i;
    const match = OPEN.exec(html);
    const numbers = match?.[1].split(",").map(Number).filter(Boolean) ?? [];
    if (match && numbers.length) {
      flush();
      const blank: Blank = {
        numbers,
        hint: "",
        nodes: [],
        formula: formula?.id ?? null,
      };
      (open.at(-1)?.nodes ?? root).push(blank);
      open.push(blank);
      i += match[0].length;
      continue;
    }
    const last = open.at(-1);
    if (last && html.startsWith("}}", i) && (!formula || last.formula === formula.id)) {
      flush();
      open.pop();
      i += 2;
      continue;
    }
    if (formula && html.startsWith(formula.close, i)) {
      text += formula.close;
      i += 2;
      formula = null;
      continue;
    }
    const close = html.startsWith("\\(", i) ? "\\)" : html.startsWith("\\[", i) ? "\\]" : null;
    if (!formula && close && html.includes(close, i + 2)) {
      formula = { id: formulas++, close };
      text += html.slice(i, i + 2);
      i += 2;
      continue;
    }
    text += html[i++];
  }
  flush();
  return root;
}

const flatten = (nodes: readonly Node[]): string =>
  nodes.map((node) => (typeof node === "string" ? node : flatten(node.nodes))).join("");

const show = (nodes: readonly Node[], number: number): string =>
  nodes
    .map((node) => {
      if (typeof node === "string") return node;
      if (!node.numbers.includes(number)) return show(node.nodes, number);
      const answer = flatten(node.nodes);
      return `{{c1::${answer}${node.hint ? `::${node.hint}` : ""}}}`;
    })
    .join("");

function numbersIn(nodes: readonly Node[], found = new Set<number>()): Set<number> {
  for (const node of nodes) {
    if (typeof node === "string") continue;
    node.numbers.forEach((number) => found.add(number));
    numbersIn(node.nodes, found);
  }
  return found;
}

/** One text per blank number, each with only that number hidden. */
export function splitBlanks(html: string): string[] {
  const nodes = parse(html);
  const numbers = [...numbersIn(nodes)].sort((a, b) => a - b);
  return numbers.length ? numbers.map((number) => show(nodes, number)) : [html];
}
