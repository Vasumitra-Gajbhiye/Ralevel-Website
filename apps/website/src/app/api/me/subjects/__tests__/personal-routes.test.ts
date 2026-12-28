import { beforeEach, describe, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({
  session: null as null | { userData: { id: string } },
  profile: null as unknown,
  countDue: vi.fn(async (id: string) => (id === "aisha" ? 7 : 99)),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/getAuthSession", () => ({ getAuthSession: async () => now.session }));
vi.mock("@/lib/data/user-profile", () => ({ getUserProfile: async () => now.profile }));
vi.mock("@/lib/data/study", () => ({
  getStudySubjects: async () => [{ slug: "law", subject: "Law", notes: 2, codes: [], boards: [], papers: [] }],
}));
vi.mock("@/lib/course/catalogue", () => ({ getCourses: async () => [] }));
vi.mock("@/lib/flashcards/progress", () => ({ countDue: now.countDue }));

const subjects = async () => (await import("../route")).GET();
const due = async () => (await import("@/app/api/flashcards/due/route")).GET();

describe("a student's own part of a shared page", () => {
  beforeEach(() => {
    now.session = null;
    now.profile = null;
    now.countDue.mockClear();
  });

  it("is refused to a guest, and no cache may keep any answer", async () => {
    for (const get of [subjects, due]) {
      const res = await get();
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(now.countDue).not.toHaveBeenCalled();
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

  it("keeps a failure out of every cache too", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    now.session = { userData: { id: "aisha" } };
    now.countDue.mockRejectedValueOnce(new Error("down"));
    const res = await due();
    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
