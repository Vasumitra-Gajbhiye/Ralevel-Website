import { beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({
  session: null as null | { userData: { id: string } },
  profile: null as unknown,
  countDue: vi.fn(async (id: string) => (id === "aisha" ? 7 : 99)),
  getSubjectProgress: vi.fn(async (id: string, decks: { slug: string }[]) => ({ [decks[0].slug]: { started: true, learned: id === "aisha" ? 3 : 99, due: 1, total: 5 } })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => now.session }));
vi.mock("@/lib/data/user-profile", () => ({ getUserProfile: async () => now.profile }));
vi.mock("@/lib/data/study", () => ({
  getStudySubjects: async () => [{ slug: "law", subject: "Law", notes: 2, codes: [], boards: [], papers: [] }],
}));
vi.mock("@/lib/course/catalogue", () => ({ getCourses: async () => [] }));
vi.mock("@/lib/flashcards/stats", () => ({ getSubjectProgress: now.getSubjectProgress }));
vi.mock("@/lib/flashcards/public", () => ({
  getSubjectDecks: async (slug: string) => (slug === "physics" ? { subject: {}, decks: [] } : null),
  getSubjectCardIds: async () => [{ id: "d1", slug: "waves", cardIds: [] }],
}));
vi.mock("@/lib/flashcards/progress", () => ({ countDue: now.countDue }));

const subjects = async () => (await import("../route")).GET();
const due = async () => (await import("@/app/api/flashcards/due/route")).GET();
const progress = async (subject = "physics") =>
  (await import("@/app/api/flashcards/progress/[subject]/route")).GET(new Request("http://localhost"), { params: Promise.resolve({ subject }) });

describe("a student's own part of a shared page", () => {
  beforeEach(() => {
    now.session = null;
    now.profile = null;
    now.countDue.mockClear();
  });

  it("is refused to a guest, and no cache may keep any answer", async () => {
    for (const get of [subjects, due, () => progress()]) {
      const res = await get();
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(now.countDue).not.toHaveBeenCalled();
    expect(now.getSubjectProgress).not.toHaveBeenCalled();
  });

  it("holds only the signed-in student's subjects", async () => {
    now.session = { userData: { id: "aisha" } };
    now.profile = {
      name: "Aisha",
      email: "aisha@example.com",
      redditUsername: "",
      discordUsername: "",
      boards: ["CAIE"],
      subjectsAS: ["CAIE::9084::Law"],
      subjectsA2: [],
      examSession: [],
    };
    const res = await subjects();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ courses: [], library: [{ slug: "law", subject: "Law", notes: 2 }], subjects: ["law"] });
  });

  it("is null for an account without a profile", async () => {
    now.session = { userData: { id: "new" } };
    expect(await (await subjects()).json()).toBeNull();
  });

  it("counts the signed-in student's own cards", async () => {
    now.session = { userData: { id: "aisha" } };
    const res = await due();
    expect(await res.json()).toEqual({ due: 7 });
    expect(now.countDue).toHaveBeenCalledWith("aisha");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("gives the signed-in student's own progress in one subject", async () => {
    now.session = { userData: { id: "aisha" } };
    const res = await progress();
    expect(await res.json()).toEqual({ waves: { started: true, learned: 3, due: 1, total: 5 } });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    // A made-up subject is not looked up.
    now.getSubjectProgress.mockClear();
    expect((await progress("nothing")).status).toBe(404);
    expect(now.getSubjectProgress).not.toHaveBeenCalled();
  });

  it("keeps a failure out of every cache too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    now.session = { userData: { id: "aisha" } };
    now.countDue.mockRejectedValueOnce(new Error("down"));
    const res = await due();
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
