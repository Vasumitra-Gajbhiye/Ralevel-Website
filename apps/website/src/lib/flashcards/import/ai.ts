// The prompt staff give an AI, and reading its reply back. Client-safe.

import type { CardInput } from "@/lib/validation/flashcards";
import { buildCard, normalizeMath, cleanTags, type ParsedCard, type ParsedDeck } from "./cards";

/* --------------------------------- Prompt --------------------------------- */

const EXAMPLE = {
  title: "Waves: key definitions",
  topic: "Waves",
  cards: [
    {
      type: "basic",
      question: "Define **frequency**.",
      answer: "The number of oscillations per unit time, $f = \\frac{1}{T}$.",
      hint: "",
      explanation: "Measured in hertz (Hz).",
      tags: ["definitions"],
    },
    {
      type: "cloze",
      text: "Light travels at {{c1::$3 \\times 10^8$ m/s::speed}} in a vacuum.",
      explanation: "",
      tags: [],
    },
  ],
};

export function aiPrompt({
  subject,
  topic,
  count,
}: {
  subject: string;
  topic: string;
  count: number;
}): string {
  return `Write ${count} flashcards for A Level ${subject || "students"}${topic ? `, on the topic "${topic}"` : ""}.

Content:
- Test one fact or idea per card, with a short, exact answer in exam wording.
- Only include facts you are sure of. Don't repeat a question.
- Use "explanation" when knowing why helps, and "hint" when a nudge helps. Otherwise leave them as "".

Two card types:
- "basic" has question, answer, hint, explanation and tags.
- "cloze" has text, explanation and tags. Write each blank as {{c1::answer}} or {{c1::answer::hint}}. All blanks in a card are hidden together, so one or two is best. It has no hint field.

Format:
- Text is Markdown. Put maths in $...$ and chemistry in $\\ce{...}$. Write a literal dollar sign as \\$. Don't use HTML or images.
- Reply with one JSON object in a code block and nothing else.
- It must be valid JSON, so every backslash is doubled: "\\\\frac", not "\\frac".

Example:
\`\`\`json
${JSON.stringify(EXAMPLE, null, 2)}
\`\`\``;
}

/* --------------------------------- Repair --------------------------------- */

// JSON reads \t, \n, \r, \b and \f as control characters, so an undoubled
// \times silently turns into a tab and "imes". These are the LaTeX commands
// that start with a letter where the control character is also plausible.
const COMMANDS = new Set(
  (
    "nabla natural ncong ne nearrow neg neq newline nexists ngeq ni nleftarrow nleq nmid not notin " +
    "nparallel nrightarrow nsubseteq nsupseteq nu nwarrow " +
    "tag tan tanh tau tbinom text textbf textit textrm textsf texttt tfrac therefore theta thickapprox " +
    "thicksim thinspace tilde times to top triangle triangleleft triangleright tt " +
    "raise rangle rarr rarrow rbrace rbrack rceil rfloor rho right rightarrow rightharpoonup " +
    "rightleftharpoons rightrightarrows rm root rvert rVert"
  ).split(" "),
);
/** What's left after the control character could start an ordinary line. */
const AMBIGUOUS = new Set(["ne", "ni", "nu", "neg", "not", "to", "tan", "top", "tt", "tag"]);

/**
 * Fixes what AIs get wrong in JSON strings: single backslashes before LaTeX,
 * raw line breaks, and commas before a closing bracket.
 */
export function repairJson(text: string): string {
  // If commands are doubled somewhere, the author knows how to escape.
  const escapes = /(?<!\\)\\\\[A-Za-z]{2,}/.test(text);
  let out = "";
  let inString = false;
  let inMath = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!inString) {
      if (ch === '"') {
        inString = true;
        inMath = false;
      }
      if (ch === "," && /^\s*[\]}]/.test(text.slice(i + 1, i + 200))) continue;
      out += ch;
      continue;
    }

    if (ch === '"') {
      inString = false;
      out += ch;
    } else if (ch === "$") {
      if (text[i + 1] === "$") {
        out += ch;
        i++;
      }
      inMath = !inMath;
      out += ch;
    } else if (ch === "\n") out += "\\n";
    else if (ch === "\t") out += "\\t";
    else if (ch === "\r") continue;
    else if (ch !== "\\") out += ch;
    else {
      const next = text[i + 1] ?? "";
      if (next === "\\") {
        const after = text[i + 2] ?? "";
        if (after === "(" || after === "[") inMath = true;
        if (after === ")" || after === "]") inMath = false;
        // In an undoubled reply, \\ inside a formula is a LaTeX line break.
        const lineBreak = !escapes && inMath && !/[A-Za-z()[\]$"\\]/.test(after);
        out += lineBreak ? "\\\\\\\\" : "\\\\";
        i++;
      } else if (next === '"' || next === "/") {
        out += ch + next;
        i++;
      } else if (next === "u" && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
        out += ch;
      } else if ("bfnrt".includes(next) && next && !isCommand(text, i + 1, inMath, escapes)) {
        out += ch + next;
        i++;
      } else {
        if (next === "(" || next === "[") inMath = true;
        if (next === ")" || next === "]") inMath = false;
        out += "\\\\";
        // Keeps \$ from opening a formula.
        if (next === "$") {
          out += "$";
          i++;
        }
      }
    }
  }
  return out;
}

function isCommand(text: string, at: number, inMath: boolean, escapes: boolean): boolean {
  const word = /^[A-Za-z]+/.exec(text.slice(at, at + 30))?.[0] ?? "";
  if (word.length < 2) return false;
  // Nobody means a backspace or a form feed.
  if (word[0] === "b" || word[0] === "f") return true;
  if (!COMMANDS.has(word)) return inMath && !escapes && word[0] !== "n";
  return AMBIGUOUS.has(word) ? inMath && !escapes : true;
}

/* --------------------------------- Reading -------------------------------- */

export class AiReplyError extends Error {}

function tryParse(text: string): unknown {
  try {
    return JSON.parse(repairJson(text));
  } catch {
    return undefined;
  }
}

/** The JSON in a reply: all of it, its code blocks, or the part in brackets. */
function extractJson(reply: string): unknown[] {
  const whole = tryParse(reply);
  if (typeof whole === "object" && whole) return [whole];

  const blocks = [...reply.matchAll(/```[\w-]*[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```/g)]
    .map((match) => tryParse(match[1]))
    .filter((value) => typeof value === "object" && value !== null);
  if (blocks.length) return blocks;

  for (const start of [/\{\s*"/, /\[\s*\{/]
    .map((open) => reply.search(open))
    .sort((a, b) => a - b)) {
    if (start < 0) continue;
    const end = Math.max(reply.lastIndexOf("}"), reply.lastIndexOf("]"));
    const value = tryParse(reply.slice(start, end + 1));
    if (typeof value === "object" && value) return [value];
  }

  const opened = /[[{]/.test(reply);
  throw new AiReplyError(
    opened && !/[\]}]\s*(?:```)?\s*$/.test(reply)
      ? "The reply looks cut off. Ask the AI for fewer cards, then paste the whole reply."
      : "There's no valid JSON in that reply. Paste the whole reply, or ask the AI to send it again as valid JSON.",
  );
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function firstText(source: Fields, ...names: string[]): string {
  for (const name of names) {
    const value = source[name];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return "";
}

function readCard(value: unknown): ParsedCard {
  const source = isObject(value) ? value : {};
  const tags = Array.isArray(source.tags)
    ? source.tags.filter((tag): tag is string => typeof tag === "string")
    : typeof source.tags === "string"
      ? source.tags.split(",")
      : [];
  const question = firstText(source, "question", "front", "term", "prompt", "text");
  const answer = firstText(source, "answer", "back", "definition");
  const explanation = firstText(source, "explanation");

  if (source.type === "cloze" && !answer) {
    const card: CardInput = {
      type: "cloze",
      text: normalizeMath(firstText(source, "text", "question")),
      explanation: normalizeMath(
        [firstText(source, "hint"), explanation].filter(Boolean).join("\n\n"),
      ),
      tags: cleanTags(tags),
    };
    return { card };
  }
  return {
    card: buildCard({ question, answer, hint: firstText(source, "hint"), explanation }, tags),
  };
}

function readDecks(value: unknown): ParsedDeck[] {
  if (Array.isArray(value)) {
    return value.some((item) => isObject(item) && Array.isArray(item.cards))
      ? value.flatMap(readDecks)
      : [{ title: "", cards: value.map(readCard) }];
  }
  if (!isObject(value)) return [];
  if (Array.isArray(value.decks)) return value.decks.flatMap(readDecks);
  const cards = value.cards ?? value.flashcards;
  if (Array.isArray(cards)) {
    return [
      {
        title: firstText(value, "title", "name").slice(0, 120),
        description: firstText(value, "description").slice(0, 500),
        topic: firstText(value, "topic").slice(0, 80),
        cards: cards.map(readCard),
      },
    ];
  }
  return ["question", "front", "text"].some((name) => name in value)
    ? [{ title: "", cards: [readCard(value)] }]
    : [];
}

export function parseAiReply(reply: string): ParsedDeck[] {
  const decks = extractJson(reply.trim())
    .flatMap(readDecks)
    .filter((deck) => deck.cards.length);
  if (!decks.length) throw new AiReplyError("That reply has no cards in it.");

  // A long answer may come as several blocks of one deck.
  const merged: ParsedDeck[] = [];
  for (const deck of decks) {
    const last = merged.at(-1);
    if (last && (!deck.title || deck.title === last.title)) last.cards.push(...deck.cards);
    else merged.push(deck);
  }
  return merged;
}
