import { MAX_CARDS_PER_DECK, MAX_DECK_BYTES, type CardInput } from "@/lib/validation/flashcards";
import { describe, expect, it, vi } from "vitest";
import { buildCard, checkCards, cleanTags, deckBytes, partTitle, splitDeck } from "../cards";
import { placeholderImage } from "../images";
import { uploadImages } from "../run";

const basic = (question: string, answer = "a") => ({
  card: buildCard({ question, answer }),
});

describe("checkCards", () => {
  it("marks duplicates in the import and in the deck, but lets them be ticked", () => {
    const checked = checkCards(
      [basic("What is **X**?"), basic("what is x?", "b"), basic("Old")],
      "d",
      [basic("old").card],
    );
    expect(checked.map((c) => [c.issue, c.canImport])).toEqual([
      [null, true],
      ["Same question as card 1", true],
      ["Already in this deck", true],
    ]);
  });

  it("doesn't call two different pictures duplicates", () => {
    const image = (n: number) => basic(`![](${placeholderImage(n)})`);
    expect(checkCards([image(1), image(2), image(1)], "d").map((c) => c.issue)).toEqual([
      null,
      null,
      "Same question as card 1",
    ]);
  });

  it("leaves out images from other sites and says so", () => {
    const [card] = checkCards([basic("Look ![](https://example.com/a.png)")], "d");
    expect(card).toMatchObject({ card: { question: "Look" }, canImport: true });
    expect(card.issue).toMatch(/another website/);
  });
});

describe("splitDeck", () => {
  it("splits at the card limit and keeps the order", () => {
    const cards = Array.from({ length: 1201 }, (_, i) => basic(`q${i}`));
    const parts = splitDeck(cards);
    expect(parts.map((p) => p.length)).toEqual([MAX_CARDS_PER_DECK, MAX_CARDS_PER_DECK, 201]);
    expect(parts.flat()).toEqual(cards);
    expect(splitDeck([])).toEqual([]);
  });

  it("splits at the size limit, counted as the server counts it", () => {
    const cards = Array.from({ length: 300 }, (_, i) => basic(`q${i}`, "é".repeat(3900)));
    const parts = splitDeck(cards);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      const saved = part.map(({ card }) => ({
        ...card,
        id: crypto.randomUUID(),
      }));
      expect(Buffer.byteLength(JSON.stringify(saved))).toBeLessThanOrEqual(MAX_DECK_BYTES);
      expect(deckBytes(part.map((c) => c.card))).toBeLessThanOrEqual(MAX_DECK_BYTES);
    }
  });

  it("names parts within the title limit", () => {
    expect(partTitle("Cells", 0, 1)).toBe("Cells");
    expect(partTitle("Cells", 1, 3)).toBe("Cells (part 2 of 3)");
    expect(partTitle("x".repeat(120), 0, 2)).toHaveLength(120);
  });
});

it("cleanTags keeps the last level and the format's limits", () => {
  expect(cleanTags(["bio::plant_cells", " ", "a", "a", "x".repeat(41)])).toEqual([
    "plant cells",
    "a",
  ]);
  expect(cleanTags(Array.from({ length: 20 }, (_, i) => `t${i}`))).toHaveLength(10);
});

describe("uploadImages", () => {
  const [one, two] = [placeholderImage(1), placeholderImage(2)];
  const cards: CardInput[] = [
    basic(`![](${one}) ![](${two})`).card,
    basic(`again ![](${one})`).card,
  ];

  it("uploads each image once and fills in the addresses", async () => {
    const upload = vi.fn(async (ref: string) => `/flashcard_images/${ref === one ? "a" : "b"}.png`);
    const done = new Map<string, string>();
    const result = await uploadImages(cards, upload, done);
    expect(result).toMatchObject([
      { question: "![](/flashcard_images/a.png) ![](/flashcard_images/b.png)" },
      { question: "again ![](/flashcard_images/a.png)" },
    ]);
    await uploadImages(cards, upload, done);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("names the card whose image failed and keeps the ones that worked", async () => {
    const done = new Map<string, string>();
    const upload = async (ref: string) => {
      if (ref === two) throw new Error("Upload failed");
      return "/flashcard_images/a.png";
    };
    await expect(uploadImages(cards, upload, done)).rejects.toThrow(
      "Card 1's image couldn't be uploaded: Upload failed",
    );
    expect(done.get(one)).toBe("/flashcard_images/a.png");
  });
});
