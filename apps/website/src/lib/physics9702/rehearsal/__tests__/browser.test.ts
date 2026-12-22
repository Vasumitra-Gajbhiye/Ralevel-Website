import { describe, expect, it } from "vitest";
import { browserChecks, isProfileCode, profileCode, type BrowserFacts } from "../browser";

const clean = (): BrowserFacts => ({
  storage: true,
  signedIn: false,
  guest: { answers: 0, sets: 0, read: 0, saved: 0 },
  entries: 0,
  waiting: 0,
  clockDays: 0,
  reporting: { live: false, reason: "pilot-rehearsal", started: false },
  server: { database: "ralevel_pilot", rehearsal: true, analytics: { live: false, reason: "pilot-rehearsal" }, redis: false },
  profile: "ABCD-2345",
});

const run = (change: (f: BrowserFacts) => void = () => {}) => {
  const facts = clean();
  change(facts);
  const results = browserChecks(facts);
  return { results, find: (id: string) => results.find((r) => r.id === id)! };
};

describe("a participant's browser", () => {
  it("is ready when clean, with only the profile code left to write down", () => {
    const { results } = run();
    expect(results.filter((r) => r.status === "fail")).toEqual([]);
    expect(results.filter((r) => r.status === "warn").map((r) => r.id)).toEqual(["profile"]);
  });

  it("stops when the browser won't keep anything", () => {
    expect(run((f) => (f.storage = false)).find("storage")).toMatchObject({ status: "fail", detail: expect.stringContaining("private browsing") });
  });

  it.each([
    ["the page's build would report", (f: BrowserFacts) => (f.reporting.live = true)],
    ["a reporting client started", (f: BrowserFacts) => (f.reporting.started = true)],
    ["the server would report", (f: BrowserFacts) => (f.server.analytics.live = true)],
  ])("stops when %s", (_, change) => {
    expect(run(change).find("reporting")).toMatchObject({ status: "fail", detail: expect.stringContaining("must send nothing") });
  });

  it("stops when the site is on any other database, naming it", () => {
    const { find } = run((f) => (f.server = { ...f.server, database: "ralevel_dev", rehearsal: false }));
    expect(find("database")).toMatchObject({ status: "fail", detail: expect.stringContaining("ralevel_dev, which is not a rehearsal database") });
  });

  it("stops when the shared cache is on", () => {
    expect(run((f) => (f.server.redis = true)).find("database").status).toBe("fail");
  });

  it("flags a moved clock, a signed-in account and waiting changes", () => {
    expect(run((f) => (f.clockDays = 1)).find("clock")).toMatchObject({ status: "warn", detail: expect.stringContaining("1 day ahead") });
    const { find } = run((f) => {
      f.signedIn = true;
      f.waiting = 2;
    });
    expect(find("account")).toMatchObject({ status: "warn", detail: expect.stringContaining("2 changes still to send") });
  });

  it("says what an earlier session left behind", () => {
    const { find } = run((f) => {
      f.guest = { answers: 5, sets: 1, read: 1, saved: 0 };
      f.entries = 4;
    });
    expect(find("earlier-work")).toMatchObject({ status: "warn", detail: expect.stringContaining("5 answers, 1 practice set, 1 lesson marked read") });
  });

  it("counts stored entries even when none is an answer, such as an account's copy", () => {
    expect(run((f) => (f.entries = 2)).find("earlier-work").detail).toContain("2 stored entries");
  });
});

describe("the profile code", () => {
  it("comes only from the random bytes it is given", () => {
    expect(profileCode(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]))).toBe("ABCD-EFGH");
    expect(profileCode(new Uint8Array([255, 254, 253, 252, 251, 250, 249, 248]))).toBe("9876-5432");
  });

  it("is recognised when kept, and anything else is replaced", () => {
    expect(isProfileCode("ABCD-EFGH")).toBe(true);
    for (const other of [null, "", "abcd-efgh", "ABCD-EFG", "ABCD-EFGI", "ABCD-EFG0", "<script>"]) expect(isProfileCode(other), String(other)).toBe(false);
  });
});
