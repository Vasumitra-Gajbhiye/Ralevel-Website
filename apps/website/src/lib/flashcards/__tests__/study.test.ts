import { describe, expect, it } from "vitest";
import { boardChoices, deckMeta, forBoard, groupByTopic } from "../browse";
import { countRatings, finishedCount, rateCard, startSession, type Rating } from "../session";
import type { Card, LiveDeckSummary } from "../types";

const card = (id: string): Card => ({
  id,
  type: "basic",
  question: id,
  answer: "A",
  hint: "",
  explanation: "",
  tags: [],
});
const deck = (patch: Partial<LiveDeckSummary>): LiveDeckSummary => ({
  slug: "d",
  title: "D",
  description: "",
  board: "",
  level: "",
  topic: "",
  cardCount: 1,
  ...patch,
});

describe("study session", () => {
  const ids = (count: number) => Array.from({ length: count }, (_, i) => card(String(i + 1)));
  const rate = (cards: Card[], ...ratings: Rating[]) =>
    ratings.reduce(rateCard, startSession(cards));

  it("finishes cards that were recalled", () => {
    const session = rate(ids(2), "got_it", "almost");
    expect(session.queue).toEqual([]);
    expect(finishedCount(session)).toBe(2);
    expect(countRatings(session)).toEqual({ forgot: 0, almost: 1, got_it: 1 });
  });

  it("brings a forgotten card back after five others", () => {
    const session = rate(ids(8), "forgot");
    expect(session.queue.map((c) => c.id)).toEqual(["2", "3", "4", "5", "6", "1", "7", "8"]);
    expect(finishedCount(session)).toBe(0);
  });

  it("repeats the last card until it's recalled, and counts only the first try", () => {
    const session = rate(ids(1), "forgot", "forgot");
    expect(session.queue).toHaveLength(1);
    const end = rateCard(session, "got_it");
    expect(finishedCount(end)).toBe(1);
    expect(countRatings(end)).toEqual({ forgot: 1, almost: 0, got_it: 0 });
    expect(rateCard(end, "forgot")).toBe(end);
  });
});

describe("browsing decks", () => {
  it("groups by topic, ignoring capitals, with the rest last", () => {
    const groups = groupByTopic([
      deck({ slug: "a" }),
      deck({ slug: "b", topic: "Waves" }),
      deck({ slug: "c", topic: "Topic 10" }),
      deck({ slug: "d", topic: "waves" }),
      deck({ slug: "e", topic: "Topic 2" }),
    ]);
    expect(groups.map((g) => [g.topic, g.decks.map((d) => d.slug)])).toEqual([
      ["Topic 2", ["e"]],
      ["Topic 10", ["c"]],
      ["Waves", ["b", "d"]],
      ["", ["a"]],
    ]);
  });

  it("offers boards only when there's a choice, and keeps decks for any board", () => {
    const caie = deck({ slug: "a", board: "CAIE" });
    const any = deck({ slug: "b" });
    const aqa = deck({ slug: "c", board: "AQA" });
    expect(boardChoices([caie, any])).toEqual([]);
    expect(boardChoices([caie, any, aqa])).toEqual(["AQA", "CAIE"]);
    expect(forBoard([caie, any, aqa], "AQA")).toEqual([any, aqa]);
    expect(forBoard([caie, any, aqa], "")).toHaveLength(3);
  });

  it("describes a deck in one line", () => {
    expect(deckMeta(deck({ board: "CAIE", level: "AS", cardCount: 24 }))).toBe("CAIE · AS · 24 cards");
    expect(deckMeta(deck({}))).toBe("1 card");
  });
});
