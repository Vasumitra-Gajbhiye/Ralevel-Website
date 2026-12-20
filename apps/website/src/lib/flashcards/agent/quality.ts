// What a machine can check about a card before a person sees it: that it
// displays properly, and that it isn't a question we already have.

import type { CardInput } from "@/lib/validation/flashcards";
import Markdown, { type Options } from "react-markdown";
import { clozeToMarkdown, parseCloze } from "../cloze";
import { REHYPE_PLUGINS, REMARK_PLUGINS } from "../markdown";
import { cardKey, cardPrompt, isFlashcardImage, plainPreview, toRenderableMarkdown } from "../text";

/* -------------------------------- Rendering ------------------------------- */

/** The few parts of a hast node this needs. */
type Node = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { className?: unknown; src?: unknown; alt?: unknown };
  children?: Node[];
};
type FileMessage = { source?: string; cause?: unknown };

/**
 * Shows `check` the tree CardText displays. It has to look straight away:
 * afterwards the renderer changes the tree, turning raw HTML into text.
 */
function inspect(markdown: string, check: (tree: Node, messages: FileMessage[]) => void) {
  const plugin = () => (tree: Node, file: { messages: FileMessage[] }) =>
    check(tree, file.messages);
  Markdown({
    children: toRenderableMarkdown(markdown),
    remarkPlugins: REMARK_PLUGINS,
    rehypePlugins: [...REHYPE_PLUGINS, plugin] as Options["rehypePlugins"],
  });
}

const isMath = ({ properties }: Node) =>
  Array.isArray(properties?.className) &&
  properties.className.some((name) => String(name).startsWith("katex"));

function textProblems(markdown: string): string[] {
  if (!markdown) return [];
  const problems: string[] = [];
  if (/\{\{c\d/.test(markdown)) {
    problems.push("a {{c1::…}} blank is left in the text. Only cloze text can have blanks.");
  }

  const visit = (node: Node) => {
    if (node.type === "raw") {
      // A closing tag would only repeat the problem.
      if (node.value?.startsWith("</")) return;
      problems.push(
        `HTML isn't allowed (${node.value?.slice(0, 40)}). Use Markdown, and write a less-than sign as \\< or inside $…$.`,
      );
    } else if (node.type === "text") {
      const code = /\\[A-Za-z]+|[\^_]\{/.exec(node.value ?? "");
      if (code) problems.push(`"${code[0]}" would show as code. Put maths inside $…$.`);
    } else if (node.tagName === "img") {
      const { src, alt } = node.properties ?? {};
      if (!isFlashcardImage(src as string | undefined)) {
        problems.push("an image isn't one of ours. Save a diagram with preview_diagram first.");
      } else if (!String(alt ?? "").trim()) {
        problems.push("an image has no alt text.");
      }
    } else if (node.tagName !== "code" && !isMath(node)) {
      // Code is meant to show as typed, and finished maths was checked above.
      node.children?.forEach(visit);
    }
  };
  inspect(markdown, (tree, messages) => {
    for (const { source, cause } of messages) {
      if (source !== "rehype-katex") continue;
      const reason = cause instanceof Error ? cause.message : "";
      problems.push(`the maths can't be displayed. ${reason.replace(/^KaTeX parse error: /, "")}`);
    }
    tree.children?.forEach(visit);
  });
  return problems;
}

/** Why the card wouldn't display properly. Empty when it's fine. */
export function renderProblems(card: CardInput): string[] {
  const sides: [string, string][] =
    card.type === "basic"
      ? [
          ["question", card.question],
          ["answer", card.answer],
          ["hint", card.hint],
        ]
      : [
          ["text", clozeToMarkdown(card.text, false)],
          ["text", clozeToMarkdown(card.text, true)],
        ];
  return [
    ...new Set(
      [...sides, ["explanation", card.explanation] as const].flatMap(([field, text]) =>
        textProblems(text).map((problem) => `${field}: ${problem}`),
      ),
    ),
  ];
}

/* ------------------------------- Duplicates ------------------------------- */

const IMAGE = /!\[[^\]]*\]\(\s*([^)\s]*)[^)]*\)/g;
const MATH = /(?<!\\)\$\$?((?:\\.|[^$\\])+)\$\$?/g;

/** Ways of asking that don't change what is asked. */
const WORDING: [RegExp, string][] = [
  [/^(?:please )?(?:(?:explain|describe|state|define|give|say) )?what (?:is|are) meant by\b/i, " "],
  [/^what (?:does|do) (.+?) mean\b/i, " $1 "],
  [/\b(?:the |a )?(?:definition|meaning) of\b/i, " "],
  [/\bthe terms?\b/i, " "],
];
const OPENERS = new Set(["define", "state", "give", "write", "name", "identify", "recall"]);
const FILLERS = new Set(["the", "a", "an", "of", "is", "are", "what"]);

/** Short words that a sentence can start with, so a capital means nothing. */
const SHORT = new Set(["if", "in", "it", "on", "at", "as", "by", "to", "do", "no"]);

const singular = (word: string) =>
  word.length > 3 && /[^sui]s$/.test(word) ? word.slice(0, -1) : word;

/** Words in order. Formulas stay whole, and short symbols keep their case (g, G). */
function words(text: string): string[] {
  const plain = (part: string) =>
    plainPreview(part)
      .replace(/[‐‑–—−]/g, "-")
      .split(/\s+/)
      .map((word) => word.replace(/^[("'“‘[]+|[)"'”’\].,;:?!]+$/g, ""))
      .filter((word) => /[\p{L}\p{N}]/u.test(word))
      .map((word, index) => {
        const lower = word.toLowerCase();
        const starts = index === 0 && (word === "A" || SHORT.has(lower));
        const symbol = word.length <= 2 && !starts && (word === "A" || !FILLERS.has(lower));
        return symbol ? word : singular(lower);
      });

  const found: string[] = [];
  let cursor = 0;
  for (const match of text.matchAll(MATH)) {
    found.push(...plain(text.slice(cursor, match.index)));
    found.push(`$${match[1].replace(/\\[,;:! ]|\s+/g, "")}$`);
    cursor = match.index + match[0].length;
  }
  return [...found, ...plain(text.slice(cursor))];
}

/** What a question is about, without the way it's asked. */
function keyWords(prompt: string): string[] {
  let text = prompt.replace(IMAGE, " ").replace(/\s+/g, " ").trim();
  for (const [pattern, replacement] of WORDING) text = text.replace(pattern, replacement);
  const all = words(text);
  let start = 0;
  while (start < all.length && (OPENERS.has(all[start]) || FILLERS.has(all[start]))) start++;
  const kept = all.slice(start).filter((word) => !FILLERS.has(word));
  return kept.length ? kept : words(prompt);
}

type Sketch = {
  key: string;
  cloze: boolean;
  images: string;
  prompt: string[];
  answer: Set<string>;
  whole: Set<string>;
};

function sketch(card: CardInput): Sketch {
  const prompt = cardPrompt(card);
  const answer =
    card.type === "basic"
      ? card.answer
      : parseCloze(card.text)
          .flatMap((part) => (part.kind === "blank" ? [part.answer] : []))
          .join(" ");
  const key = keyWords(prompt);
  const answerWords = words(answer).filter((word) => !FILLERS.has(word));
  return {
    key: cardKey(card),
    cloze: card.type === "cloze",
    images: [...prompt.matchAll(IMAGE)].map((match) => match[1]).join(" "),
    prompt: key,
    answer: new Set(answerWords),
    whole: new Set([...key, ...answerWords]),
  };
}

/** Shared words as a part of all words: 0 for none, 1 for the same set. */
function overlap(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared++;
  const total = a.size + b.size - shared;
  return total ? shared / total : 0;
}

function compare(a: Sketch, b: Sketch): "same" | "close" | null {
  const sameWords = a.prompt.join(" ") === b.prompt.join(" ");
  // cardKey ignores case, which tells g from G.
  if (a.key === b.key && sameWords) return "same";
  // "What does this graph show?" is a new question for every graph.
  if (a.images !== b.images) return null;

  const sameAnswer = overlap(a.answer, b.answer) >= 0.8;
  if (sameWords) {
    // One sentence can be blanked in different places.
    return (a.cloze || b.cloze) && !sameAnswer ? "close" : "same";
  }

  const setA = new Set(a.prompt);
  const setB = new Set(b.prompt);
  const shared = overlap(setA, setB);
  if (shared >= 0.75 && sameAnswer) {
    // With a short answer ("It increases"), swapping one word can make a
    // different question. Only an added word is safe to call the same.
    const onlyAdds = shared === Math.min(setA.size, setB.size) / Math.max(setA.size, setB.size);
    return onlyAdds || Math.min(a.answer.size, b.answer.size) >= 4 ? "same" : "close";
  }
  return shared >= 0.6 || overlap(a.whole, b.whole) >= 0.75 ? "close" : null;
}

/** What the student is asked, with blanks still hidden, so it gives no answers away. */
export function questionOnly(card: CardInput): string {
  return card.type === "basic"
    ? card.question
    : parseCloze(card.text)
        .map((part) => (part.kind === "text" ? part.value : "____"))
        .join("");
}

export type ExistingCard = { card: CardInput; deckId: string; deckTitle: string };
export type Duplicates = {
  /** A card that asks the same thing. */
  same?: string;
  /** Cards that might, for the writer to judge. */
  close: string[];
};

const MAX_CLOSE = 3;

/** Compares each new card with the existing ones and with those before it. */
export function findDuplicates(
  cards: readonly CardInput[],
  existing: readonly ExistingCard[],
): Duplicates[] {
  const known = existing.map(({ card, deckId, deckTitle }) => ({
    sketch: sketch(card),
    label: `"${questionOnly(card).slice(0, 200)}" in "${deckTitle}" (deck ${deckId}${card.id ? `, card ${card.id}` : ""})`,
  }));

  return cards.map((card, index) => {
    const mine = sketch(card);
    const result: Duplicates = { close: [] };
    for (const other of known) {
      const match = compare(mine, other.sketch);
      if (match === "same") {
        result.same = other.label;
        break;
      }
      if (match === "close" && result.close.length < MAX_CLOSE && !result.close.includes(other.label)) {
        result.close.push(other.label);
      }
    }
    known.push({ sketch: mine, label: `card ${index + 1} in this call` });
    return result;
  });
}
