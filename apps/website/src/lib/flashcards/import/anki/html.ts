// Turns an Anki field, which is HTML, into our Markdown. Works without a DOM,
// so it can run in a worker.

import rehypeParse from "rehype-parse";
import { unified } from "unified";

type HtmlNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HtmlNode[];
};

type Context = {
  image: (src: string) => string | null;
  links: boolean;
  bold?: boolean;
  italic?: boolean;
};

const parser = unified().use(rehypeParse, { fragment: true });
const parse = (html: string) => parser.parse(html) as unknown as HtmlNode;

// Private-use characters that mark places in the text while it's being built.
const LINE_START = "\uE000";
const MATH_OPEN = "\uE001";
const MATH_CLOSE = "\uE002";
const BLOCK = "\uE003";
const MARKS = /[\uE000-\uE003]/g;

const MATH =
  /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]|\[\$\]([\s\S]*?)\[\/\$\]|\[\$\$\]([\s\S]*?)\[\/\$\$\]|\[latex\]([\s\S]*?)\[\/latex\]/gi;

const SKIPPED = new Set(["script", "style", "head", "title", "audio", "video", "iframe", "object"]);
const LINE_BLOCKS = new Set([
  "div",
  "section",
  "article",
  "header",
  "footer",
  "figure",
  "figcaption",
  "center",
  "dd",
  "dt",
  "dl",
]);
const SPACED_BLOCKS = new Set(["p", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6"]);

const SUPERSCRIPT: Record<string, string> = Object.fromEntries(
  [..."0123456789+-−=()ni"].map((ch, i) => [ch, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿⁱ"][i]]),
);
const SUBSCRIPT: Record<string, string> = Object.fromEntries(
  [..."0123456789+-−=()"].map((ch, i) => [ch, [..."₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎"][i]]),
);

function plainText(node: HtmlNode): string {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(plainText).join("");
}

/** LaTeX as typed: no tags, real characters, one line. */
const mathText = (html: string) =>
  plainText(parse(html.replace(/<(?:br|\/?div|\/?p)\b[^>]*>/gi, " ")))
    .replace(/\s+/g, " ")
    .trim();

/** Stops ordinary characters from being read as Markdown. */
function escapeText(value: string): string {
  return (
    value
      .replace(/[\\`$<~]/g, "\\$&")
      .replace(/(?<! )\*|\*(?! )/g, "\\*")
      .replace(/(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, "\\_")
      .replace(/\](?=\()/g, "\\]")
      .replace(/&(?=#?\w+;)/g, "\\&")
      // These only mean something at the start of a line; "- 3" is a number.
      .replace(/^(\s*)(?=[>#]|[-+*] ?\d|-{3,}|=+\s*$)/, `$1${LINE_START}`)
      .replace(/^(\s*\d+)(?=[.)]\s*$)/, `$1${LINE_START}`)
  );
}

/** Wraps each line, keeping spaces outside the marks as Markdown requires. */
const wrap = (text: string, mark: string) =>
  text
    .split("\n")
    .map((line) => {
      const [, before, inner, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(line) ?? ["", "", line, ""];
      return inner ? before + mark + inner + mark + after : line;
    })
    .join("\n");

function script(node: HtmlNode, context: Context, kind: "^" | "_"): string {
  const text = plainText(node).trim();
  const table = kind === "^" ? SUPERSCRIPT : SUBSCRIPT;
  if (!text) return "";
  if ([...text].every((ch) => ch in table)) return [...text].map((ch) => table[ch]).join("");
  // A blank or formula inside can't go into another formula.
  if (/\{\{c|\}\}|::/.test(text) || text.includes(MATH_OPEN)) {
    return `${kind}(${children(node, context)})`;
  }
  return `$${kind}{\\text{${text.replace(/[\\{}$%&#_^~]/g, (ch) => (/[\\^~]/.test(ch) ? "" : `\\${ch}`))}}}$`;
}

function list(node: HtmlNode, context: Context): string {
  const items = (node.children ?? []).filter((child) => child.tagName === "li");
  const lines = items.map((item, index) => {
    const marker = node.tagName === "ol" ? `${index + 1}. ` : "- ";
    const body = tidy(children(item, context)).replace(/\n{2,}/g, "\n");
    return marker + body.replace(/\n/g, `\n${" ".repeat(marker.length)}`);
  });
  return `\n\n${lines.join("\n")}\n\n`;
}

function table(node: HtmlNode, context: Context): string {
  const rows: string[][] = [];
  const visit = (current: HtmlNode) => {
    if (current.tagName === "tr") {
      rows.push(
        (current.children ?? [])
          .filter((cell) => cell.tagName === "td" || cell.tagName === "th")
          .map((cell) =>
            tidy(children(cell, context))
              .replace(/\s*\n\s*/g, " ")
              .replace(/\|/g, "\\|"),
          ),
      );
    } else current.children?.forEach(visit);
  };
  visit(node);

  const width = Math.max(0, ...rows.map((row) => row.length));
  if (width === 0) return "";
  // A one-column or one-row table is only there for layout.
  if (width === 1 || rows.length === 1) return `\n${rows.flat().join("\n")}\n`;
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`;
  const [head, ...body] = rows;
  return `\n\n${[line(head), line(Array(width).fill("---")), ...body.map(line)].join("\n")}\n\n`;
}

const children = (node: HtmlNode, context: Context): string =>
  (node.children ?? []).map((child) => render(child, context)).join("");

function render(node: HtmlNode, context: Context): string {
  if (node.type === "text") return escapeText((node.value ?? "").replace(/\s+/g, " "));
  const tag = node.tagName ?? "";
  if (SKIPPED.has(tag)) return "";

  switch (tag) {
    case "br":
      return "\n";
    case "hr":
      return "\n\n---\n\n";
    case "img": {
      const src = String(node.properties?.src ?? "");
      const path = src && context.image(src);
      const alt = String(node.properties?.alt ?? "")
        .replace(/[[\]\\\n]/g, " ")
        .trim();
      return path ? `![${alt}](${path})` : "";
    }
    case "b":
    case "strong":
      return context.bold
        ? children(node, context)
        : wrap(children(node, { ...context, bold: true }), "**");
    case "i":
    case "em":
      return context.italic
        ? children(node, context)
        : wrap(children(node, { ...context, italic: true }), "*");
    case "sup":
      return script(node, context, "^");
    case "sub":
      return script(node, context, "_");
    case "code": {
      const text = plainText(node);
      return text.trim() && !/[`\uE001]|\{\{c/.test(text) ? `\`${text}\`` : children(node, context);
    }
    case "a": {
      const text = children(node, context);
      const href = String(node.properties?.href ?? "");
      const usable = context.links && /^https?:\/\/[^\s()]+$/i.test(href) && text.trim();
      return usable ? `[${text.trim()}](${href})` : text;
    }
    case "ul":
    case "ol":
      return list(node, context);
    case "table":
      return table(node, context);
  }

  const inner = children(node, context);
  if (SPACED_BLOCKS.has(tag)) return `\n\n${inner}\n\n`;
  return LINE_BLOCKS.has(tag) ? `${BLOCK}${inner}${BLOCK}` : inner;
}

const tidy = (text: string) =>
  text
    .replace(/\u00a0/g, " ")
    // Neighbouring blocks are one line apart. An empty one, <div><br></div>,
    // is a blank line, but a <br> right before a block adds nothing.
    .replace(/(?<!\uE003 *)\n *(?=\uE003)/g, "")
    .replace(/[ \n]*\uE003[ \n\uE003]*/g, (run) => (run.includes("\n") ? "\n\n" : "\n"))
    .replace(/[ \t]+$/gm, "")
    // Keep indents, which nest lists, but not enough of one to make a code block.
    .replace(/^ +(?![ ]*(?:[-|]|\d+\.) )/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/**
 * `image` gives the address to use for a file name, or null to leave it out.
 * Blanks ({{c1::…}}) pass through untouched.
 */
export function htmlToMarkdown(html: string, image: Context["image"] = () => null): string {
  const formulas: string[] = [];
  const prepared = html
    .replace(MARKS, "")
    .replace(/\[sound:[^\]]*\]|\[anki:(?:play|tts)[^\]]*\](?:[^[]*\[\/anki:tts\])?/gi, "")
    .replace(MATH, (_, inline, display, oldInline, oldDisplay, latex) => {
      const isDisplay = display !== undefined || oldDisplay !== undefined;
      let math = mathText(inline ?? display ?? oldInline ?? oldDisplay ?? latex);
      if (!math) return "";
      // [latex] blocks bring their own dollar signs, and may hold plain text.
      if (latex !== undefined) {
        const whole = /^\$+([^$]+)\$+$/.exec(math);
        if (!whole && math.includes("$")) return math;
        math = whole ? whole[1].trim() : math;
      }
      formulas.push(isDisplay ? `$$${math}$$` : `$${math}$`);
      const mark = `${MATH_OPEN}${formulas.length - 1}${MATH_CLOSE}`;
      return isDisplay ? `<div>${mark}</div>` : mark;
    });

  const markdown = render(parse(prepared), {
    image,
    links: !prepared.includes("{{c"),
  });
  return tidy(markdown)
    .replace(/^([ \t]*(?:\d+)?)\uE000/gm, "$1\\")
    .replace(/\uE000/g, "")
    .replace(/\uE001(\d+)\uE002/g, (_, index: string) => formulas[Number(index)]);
}
