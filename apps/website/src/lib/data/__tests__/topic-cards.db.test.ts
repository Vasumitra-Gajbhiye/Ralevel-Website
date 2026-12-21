// Opt-in: MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm exec vitest run <file>
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const enabled = process.env.RUN_DB_TESTS === "1";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data-cache", () => ({
  cachedQuery: (_key: string[], fn: () => Promise<unknown>) => fn(),
}));

const CODE = "9998";
const base = {
  board: "cambridge", level: "as-level", subject: "physics", code: CODE,
  chapterSlug: "c", chapter: "1", chapterTitle: "C", introMarkdown: "",
  detailedNotesMarkdown: "", quickRevisionMarkdown: "", published: true,
};
const cards = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `c${i}`, question: "q", answer: "a" }));

describe.skipIf(!enabled)("getChapterCardTopics (test database)", () => {
  let db: mongoose.mongo.Db;
  let mod: typeof import("../topic-cards");

  beforeAll(async () => {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27028/ralevel_test";
    await (await import("@/lib/mongodb")).default();
    db = mongoose.connection.db!;
    mod = await import("../topic-cards");
    await db.collection("topics").deleteMany({ code: CODE });
    await db.collection("topics").insertMany([
      { ...base, title: "Ten", slug: "ten", topicId: "1.10", flashcards: { cards: cards(3) } },
      { ...base, title: "Two", slug: "two", topicId: "1.2", flashcards: { cards: cards(10) } },
      { ...base, title: "None", slug: "none", topicId: "1.3" },
      { ...base, title: "Empty", slug: "empty", topicId: "1.4", flashcards: { cards: [] } },
      { ...base, title: "Draft", slug: "draft", topicId: "1.5", published: false, flashcards: { cards: cards(2) } },
      { ...base, title: "Other", slug: "other", topicId: "2.1", chapterSlug: "d", flashcards: { cards: cards(2) } },
    ]);
  });

  afterAll(async () => {
    if (!db) return;
    await db.collection("topics").deleteMany({ code: CODE });
    await mongoose.disconnect();
  });

  it("lists published topics with real cards, counts only, in syllabus order", async () => {
    const rows = await mod.getChapterCardTopics("cambridge", "as-level", "physics", CODE, "c");
    expect(rows).toEqual([
      { title: "Two", slug: "two", topicId: "1.2", cards: 10 },
      { title: "Ten", slug: "ten", topicId: "1.10", cards: 3 },
    ]);
  });

  it("returns nothing for an unknown chapter", async () => {
    expect(await mod.getChapterCardTopics("cambridge", "as-level", "physics", CODE, "nope")).toEqual([]);
  });
});
