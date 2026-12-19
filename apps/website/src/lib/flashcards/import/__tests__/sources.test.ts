import { describe, expect, it } from "vitest";
import { aiPrompt, parseAiReply } from "../ai";
import { buildCard, checkCards, guessFields, looksLikeHeader } from "../cards";
import { csvCards, decodeText, parseCsv } from "../csv";
import { parsePaste } from "../paste";

const qa = (cards: { card: unknown }[]) =>
  cards.map(({ card }) => {
    const { question, answer } = card as { question: string; answer: string };
    return [question, answer];
  });

describe("parsePaste", () => {
  it("reads Quizlet's default, tab and new line", () => {
    expect(qa(parsePaste("mole\t6.02 × 10^23 particles\r\nion\tA charged particle\n\n"))).toEqual([
      ["mole", "6.02 × 10^23 particles"],
      ["ion", "A charged particle"],
    ]);
  });

  it("takes custom separators and splits only on the first one", () => {
    expect(qa(parsePaste("a - b - c;;d - e\nf", { field: " - ", card: ";;" }))).toEqual([
      ["a", "b - c"],
      ["d", "e\nf"],
    ]);
    expect(qa(parsePaste("a|b\n\nc|d", { field: "|", card: "\\n\\n" }))).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("reports a line with no separator instead of dropping it", () => {
    const [card] = checkCards(parsePaste("just a term"), "x");
    expect(card).toMatchObject({
      issue: "Answer is required",
      canImport: false,
    });
  });
});

describe("CSV", () => {
  it("handles quotes, commas, line breaks and tabs", () => {
    const rows = parseCsv('Question,Answer\n"What, exactly?","Two\nlines"\n');
    expect(rows).toEqual([
      ["Question", "Answer"],
      ["What, exactly?", "Two\nlines"],
    ]);
    expect(parseCsv("a\tb\nc\td")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("matches columns by name, whatever their order", () => {
    const rows = parseCsv(
      "Tags,Back,Front,Hint,Back Extra\nunits; force,newton,Unit of force?,N,kg m s^-2",
    );
    expect(looksLikeHeader(rows[0])).toBe(true);
    const map = guessFields(rows[0]);
    expect(map).toEqual({
      question: 2,
      answer: 1,
      hint: 3,
      explanation: 4,
      tags: 0,
    });
    expect(csvCards(rows, map, true)).toEqual([
      {
        card: {
          type: "basic",
          question: "Unit of force?",
          answer: "newton",
          hint: "N",
          explanation: "kg m s^-2",
          tags: ["units", "force"],
        },
      },
    ]);
  });

  it("uses the first two columns when there are no names", () => {
    expect(looksLikeHeader(["Define a mole", "6.02e23"])).toBe(false);
    expect(guessFields(["Define a mole", "6.02e23"])).toMatchObject({
      question: 0,
      answer: 1,
      hint: null,
    });
  });

  it("reads the encodings Excel writes", () => {
    expect(decodeText(new TextEncoder().encode("°C"))).toBe("°C");
    expect(decodeText(new Uint8Array([0xb0, 0x43]))).toBe("°C");
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0xb0, 0x00]))).toBe("°");
  });
});

describe("buildCard", () => {
  it("turns a question with a blank into a blanks card and keeps the rest", () => {
    expect(
      buildCard({
        question: "The {{c1::nucleus}}",
        answer: "extra",
        hint: "cell",
      }),
    ).toEqual({
      type: "cloze",
      text: "The {{c1::nucleus}}",
      explanation: "extra\n\ncell",
      tags: [],
    });
  });

  it("uses dollar signs for maths", () => {
    expect(buildCard({ question: "\\(x^2\\)", answer: "\\[ y \\]" })).toMatchObject({
      question: "$x^2$",
      answer: "$$y$$",
    });
  });
});

describe("parseAiReply", () => {
  const card = (question: string, answer: string) =>
    `{"type":"basic","question":"${question}","answer":"${answer}"}`;
  const first = (reply: string) => parseAiReply(reply)[0].cards[0].card;

  it("reads the example from our own prompt", () => {
    const prompt = aiPrompt({ subject: "Physics", topic: "Waves", count: 20 });
    expect(prompt).toContain("Write 20 flashcards for A Level Physics");
    const [deck] = parseAiReply(prompt.slice(prompt.indexOf("```json")));
    expect(deck).toMatchObject({
      title: "Waves: key definitions",
      topic: "Waves",
    });
    expect(checkCards(deck.cards, "x").map((c) => c.issue)).toEqual([null, null]);
    expect(deck.cards[0].card).toMatchObject({
      answer: "The number of oscillations per unit time, $f = \\frac{1}{T}$.",
    });
  });

  it("accepts code fences with chat around them, and bare arrays", () => {
    const fenced = `Sure! [Here] you go:\n\`\`\`json\n{"title":"T","cards":[${card("q", "a")}]}\n\`\`\`\nAnything else?`;
    expect(parseAiReply(fenced)).toMatchObject([
      { title: "T", cards: [{ card: { question: "q" } }] },
    ]);
    expect(parseAiReply(`[${card("q", "a")},${card("r", "b")},]`)[0].cards).toHaveLength(2);
    expect(parseAiReply(`Here: [${card("q", "a")}] Done.`)[0].cards).toHaveLength(1);
  });

  it("joins a deck sent in several blocks, and keeps separate decks apart", () => {
    const block = (body: string) => `\`\`\`json\n${body}\n\`\`\``;
    expect(
      parseAiReply(
        `${block(`{"title":"T","cards":[${card("q", "a")}]}`)}\n${block(`[${card("r", "b")}]`)}`,
      ),
    ).toMatchObject([{ title: "T", cards: [{}, {}] }]);
    expect(
      parseAiReply(
        `[{"title":"A","cards":[${card("q", "a")}]},{"title":"B","cards":[${card("q", "a")}]}]`,
      ).map((d) => d.title),
    ).toEqual(["A", "B"]);
  });

  it("repairs LaTeX that JSON would silently damage", () => {
    const damaged = String.raw`$\frac{a}{b} \times \theta \neq \beta \rho \nu \text{ N} \to \alpha$`;
    expect(first(`[${card(damaged, "a")}]`)).toMatchObject({
      question: damaged,
    });
    expect(first(`[${card(String.raw`Use \times here`, "a")}]`)).toMatchObject({
      question: "Use \\times here",
    });
  });

  it("leaves correct escapes alone", () => {
    expect(
      first(
        `[${card(String.raw`$\\frac{a}{b}$\nnew line\tand \"quotes\" \u00b0C`, String.raw`$\\nu$`)}]`,
      ),
    ).toMatchObject({
      question: '$\\frac{a}{b}$\nnew line\tand "quotes" °C',
      answer: "$\\nu$",
    });
  });

  it("keeps real line breaks in an undoubled reply", () => {
    expect(first(`[${card(String.raw`One\nnot two\ne = 3 $\alpha$`, "a\nb")}]`)).toMatchObject({
      question: "One\nnot two\ne = 3 $\\alpha$",
      answer: "a\nb",
    });
  });

  it("keeps LaTeX row breaks and delimiters in an undoubled reply", () => {
    expect(
      first(`[${card(String.raw`$\begin{pmatrix}1 \\ 2\end{pmatrix}$`, String.raw`\(x\)`)}]`),
    ).toMatchObject({
      question: "$\\begin{pmatrix}1 \\\\ 2\\end{pmatrix}$",
      answer: "$x$",
    });
  });

  it("says when a reply is cut off or isn't JSON", () => {
    expect(() => parseAiReply(`\`\`\`json\n{"cards":[${card("q", "a")},{"type":"ba`)).toThrow(
      /cut off/,
    );
    expect(() => parseAiReply("I can't help with that.")).toThrow(/no valid JSON/);
    expect(() => parseAiReply('{"title":"T","cards":[]}')).toThrow(/no cards/);
  });

  it("shows a malformed card as a problem", () => {
    const [deck] = parseAiReply('{"cards":[{"type":"cloze","text":"no blank"},"oops"]}');
    expect(checkCards(deck.cards, "x").map((c) => c.issue)).toEqual([
      "Add at least one blank, like {{c1::answer}}",
      "Question is required",
    ]);
  });
});
