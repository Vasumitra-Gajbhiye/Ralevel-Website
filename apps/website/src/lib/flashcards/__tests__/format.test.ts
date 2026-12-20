import {
  addCardsSchema,
  cardInputSchema,
  deckActionSchema,
  deckInputSchema,
  deckUpdateSchema,
  flashcardIssue,
  MAX_CARDS_PER_DECK,
} from "@/lib/validation/flashcards";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { clozeToMarkdown, hasBlank, parseCloze } from "../cloze";
import { diffCards } from "../diff";
import { cardKey, mapCardText, plainPreview, stripForeignImages, toRenderableMarkdown } from "../text";
import type { Card } from "../types";

const basic = (question: string, answer = "A", extra = {}) => ({
  type: "basic" as const,
  question,
  answer,
  ...extra,
});

describe("card format", () => {
  it("fills in optional fields", () => {
    expect(cardInputSchema.parse(basic(" Q "))).toEqual({
      type: "basic",
      question: "Q",
      answer: "A",
      hint: "",
      explanation: "",
      tags: [],
    });
  });

  it("names the card that has a problem", () => {
    const result = deckInputSchema.safeParse({
      subject: "physics",
      title: "Waves",
      cards: [basic("Q"), basic("Q", "  ")],
    });
    expect(flashcardIssue(result.error!)).toBe("Card 2: Answer is required");
  });

  it("needs a blank in fill-in-the-blank cards", () => {
    expect(cardInputSchema.safeParse({ type: "cloze", text: "No blank" }).success).toBe(false);
    expect(cardInputSchema.safeParse({ type: "cloze", text: "{{c1::}}" }).success).toBe(false);
    expect(cardInputSchema.safeParse({ type: "cloze", text: "A {{c1::b}}" }).success).toBe(true);
  });

  it("limits the number of cards", () => {
    const cards = Array.from({ length: MAX_CARDS_PER_DECK + 1 }, (_, i) => basic(`Q${i}`));
    expect(addCardsSchema.safeParse({ cards }).success).toBe(false);
    expect(addCardsSchema.safeParse({ cards: cards.slice(1) }).success).toBe(true);
    expect(addCardsSchema.safeParse({ cards: [] }).success).toBe(false);
  });

  it("needs a note when asking for changes", () => {
    expect(deckActionSchema.safeParse({ action: "request_changes", revision: 1 }).success).toBe(false);
    expect(deckActionSchema.safeParse({ action: "publish", revision: 1 }).success).toBe(true);
  });

  it("can be described as JSON Schema, for AI prompts and MCP tools", () => {
    for (const schema of [deckInputSchema, deckUpdateSchema, addCardsSchema]) {
      expect(() => z.toJSONSchema(schema, { io: "input" })).not.toThrow();
    }
    expect(JSON.stringify(z.toJSONSchema(deckInputSchema, { io: "input" }))).toContain("{{c1::answer}}");
  });
});

describe("blanks", () => {
  it("splits text, answers and hints", () => {
    expect(parseCloze("Light is {{c1::fast::speed}}, {{c2::very}}.")).toEqual([
      { kind: "text", value: "Light is " },
      { kind: "blank", number: 1, answer: "fast", hint: "speed" },
      { kind: "text", value: ", " },
      { kind: "blank", number: 2, answer: "very", hint: "" },
      { kind: "text", value: "." },
    ]);
  });

  it("keeps LaTeX braces inside an answer", () => {
    for (const answer of ["$\\frac{a}{b}$", "$\\frac{a}{\\sqrt{b}}$", "$\\{1\\}$"]) {
      expect(parseCloze(`x {{c1::${answer}}} y`)[1]).toMatchObject({ answer });
    }
    expect(parseCloze("{{c1::\\frac{a}{b}}}")).toEqual([
      { kind: "blank", number: 1, answer: "\\frac{a}{b}", hint: "" },
    ]);
  });

  it("treats an unfinished blank, and plain LaTeX, as text", () => {
    expect(hasBlank("{{c1::oops")).toBe(false);
    expect(hasBlank("$\\frac{{a}}{b}$")).toBe(false);
  });

  it("hides and shows answers", () => {
    const text = "Speed is {{c1::$v$::letter}} [m]";
    expect(clozeToMarkdown(text, false)).toBe("Speed is [\\[letter\\]](#blank) [m]");
    expect(clozeToMarkdown(text, true)).toBe("Speed is [$v$](#blank) [m]");
    expect(clozeToMarkdown("{{c1::a}}", false)).toBe("[…](#blank)");
  });

  it("draws a box for a blank inside a formula", () => {
    const text = "$E = {{c1::mc^2}}$ and {{c2::mass}}";
    expect(clozeToMarkdown(text, false)).toBe("$E = \\boxed{\\text{?}}$ and […](#blank)");
    expect(clozeToMarkdown(text, true)).toBe("$E = \\boxed{mc^2}$ and [mass](#blank)");
  });
});

describe("text helpers", () => {
  it("keeps our images and drops the rest", () => {
    const ours = "![Cell](/flashcard_images/abc123.png)";
    expect(stripForeignImages(`${ours} ![x](https://evil.test/a.png)`)).toEqual({
      text: ours,
      removed: 1,
    });
    expect(stripForeignImages("![x](/flashcard_images/../secret.png)").removed).toBe(1);
  });

  it("previews as one plain line", () => {
    expect(plainPreview("**Define**\n`x` ![](/flashcard_images/a.png)")).toBe("Define x [image]");
  });

  it("spots repeated questions", () => {
    const card = cardInputSchema.parse(basic("**What** is  it?"));
    expect(cardKey(card)).toBe(cardKey(cardInputSchema.parse(basic("what is it?"))));
  });

  it("only touches text fields", () => {
    const card = cardInputSchema.parse(basic("q", "a", { tags: ["t"] }));
    expect(mapCardText(card, (t) => t.toUpperCase())).toMatchObject({
      type: "basic",
      question: "Q",
      tags: ["t"],
    });
  });

  it("keeps line breaks and puts one-line formulas on their own", () => {
    expect(toRenderableMarkdown("a\nb\n\nc")).toBe("a  \nb\n\nc");
    expect(toRenderableMarkdown("So:\n$$x^2$$")).toMatch(/\n\$\$ *\nx\^2 *\n\$\$ *\n$/);
  });
});

describe("diffCards", () => {
  const card = (id: string, question: string): Card =>
    ({ ...cardInputSchema.parse(basic(question)), id }) as Card;

  it("marks new, edited and removed cards, and ignores order", () => {
    const live = [card("a", "1"), card("b", "2"), card("c", "3")];
    const { changes, removed } = diffCards(live, [card("c", "3"), card("a", "1!"), card("d", "4")]);
    expect(Object.fromEntries(changes)).toEqual({ c: null, a: "edited", d: "new" });
    expect(removed.map((c) => c.id)).toEqual(["b"]);
  });
});
