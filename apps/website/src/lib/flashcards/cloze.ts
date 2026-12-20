// Fill-in-the-blank text, in Anki's syntax: {{c1::answer}} or
// {{c1::answer::hint}}. Braces are balanced rather than matched with a regex,
// because answers often hold LaTeX: {{c1::$\frac{a}{b}$}}. Client-safe.

export type ClozePart =
  | { kind: "text"; value: string }
  | { kind: "blank"; number: number; answer: string; hint: string };

const OPEN = /\{\{c(\d{1,3})::/g;

/** Index of the closing `}}` for a blank whose content starts at `from`. */
function findClose(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\") i++;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      if (depth > 0) depth--;
      else if (text[i + 1] === "}") return i;
    }
  }
  return -1;
}

export function parseCloze(text: string): ClozePart[] {
  const parts: ClozePart[] = [];
  let cursor = 0;
  OPEN.lastIndex = 0;

  for (let match = OPEN.exec(text); match; match = OPEN.exec(text)) {
    const start = match.index + match[0].length;
    const end = findClose(text, start);
    if (end < 0) break;
    const [answer, ...hint] = text.slice(start, end).split("::");
    if (match.index > cursor) parts.push({ kind: "text", value: text.slice(cursor, match.index) });
    parts.push({
      kind: "blank",
      number: Number(match[1]),
      answer: answer.trim(),
      hint: hint.join("::").trim(),
    });
    cursor = end + 2;
    OPEN.lastIndex = cursor;
  }

  if (cursor < text.length) parts.push({ kind: "text", value: text.slice(cursor) });
  return parts;
}

export function hasBlank(text: string): boolean {
  return parseCloze(text).some((part) => part.kind === "blank" && part.answer !== "");
}

/** Whether `$` math is still open at the end of `text`. */
function endsInMath(text: string, open: boolean): boolean {
  let inMath = open;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === "$") {
      if (text[i + 1] === "$") i++;
      inMath = !inMath;
    }
  }
  return inMath;
}

/** Marks a blank for the renderer, which styles links to this address. */
export const BLANK_HREF = "#blank";

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, " ");
/** Keeps stray brackets from ending the link early; leaves images alone. */
const linkText = (text: string) =>
  text.includes("](") ? text : text.replace(/(?<!\\)([[\]])/g, "\\$1");

/** Markdown for a blanks card with its answers hidden or shown. */
export function clozeToMarkdown(text: string, revealed: boolean): string {
  let inMath = false;
  return parseCloze(text)
    .map((part) => {
      if (part.kind === "text") {
        inMath = endsInMath(part.value, inMath);
        return part.value;
      }
      if (inMath) {
        // Inside a formula a link can't be used, so draw a box instead.
        return revealed
          ? `\\boxed{${part.answer}}`
          : `\\boxed{\\text{${part.hint.replace(/[\\{}$]/g, "") || "?"}}}`;
      }
      // Brackets, so a hint can't be mistaken for the answer.
      const shown = revealed ? part.answer : part.hint ? `[${part.hint}]` : "…";
      return `[${linkText(oneLine(shown))}](${BLANK_HREF})`;
    })
    .join("");
}

/** The text with every blank filled in. */
export const fillBlanks = (text: string) =>
  parseCloze(text)
    .map((part) => (part.kind === "text" ? part.value : part.answer))
    .join("");
