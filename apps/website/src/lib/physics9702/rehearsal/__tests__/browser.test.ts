import { describe, expect, it } from "vitest";
import { browserChecks, isProfileCode, profileCode, olderAnswers, sendWithdrawal, withdrawReports, type BrowserFacts } from "../browser";

const clean = (): BrowserFacts => ({
  storage: true,
  signedIn: false,
  guest: { answers: 0, sets: 0, read: 0, saved: 0 },
  entries: 0,
  waiting: 0,
  clockDays: 0,
  reporting: { live: false, reason: "pilot-rehearsal", started: false },
  server: { database: "ralevel_pilot", rehearsal: true, analytics: { live: false, reason: "pilot-rehearsal" }, redis: false, reports: "off", accountsClosed: true },
  receipts: 0,
  older: { answers: 0, questions: [] },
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
    // A guest-only session, which is how pilot:dev starts unless told otherwise.
    expect(find("account")).toMatchObject({ status: "fail", detail: expect.stringContaining("2 changes still to send") });
    expect(find("account").detail).toContain("for guests only");
  });

  it("treats sign-in being open as something to check, signed in or not", () => {
    const open = (f: BrowserFacts) => (f.server.accountsClosed = false);
    expect(run(open).find("account")).toMatchObject({ status: "warn", detail: expect.stringContaining("started with --accounts") });
    expect(run((f) => (open(f), (f.signedIn = true))).find("account")).toMatchObject({ status: "warn", detail: expect.stringContaining("should start signed out") });
    expect(run().find("account")).toMatchObject({ status: "pass", detail: expect.stringContaining("sign-in pages are closed") });
  });

  it("says whether a report can be stored, and counts the ones this browser sent", () => {
    expect(run().find("reports")).toMatchObject({ status: "pass", detail: expect.stringContaining("Stores nothing in this session") });
    expect(run((f) => (f.server.reports = "receipts")).find("reports")).toMatchObject({ status: "warn", detail: expect.stringContaining("only if that was agreed") });
    expect(run((f) => (f.server.reports = "on")).find("reports")).toMatchObject({ status: "warn", detail: expect.stringContaining("can’t be withdrawn later") });
    // Reports sent before the switch was turned off still count.
    const sent = run((f) => (f.receipts = 2)).find("reports");
    expect(sent).toMatchObject({ status: "warn", detail: expect.stringContaining("2 reports that the rehearsal database still holds") });
    expect(sent.detail).toContain("withdraws them first");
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

describe("answers marked against a replaced version", () => {
  const current = [
    { id: "p21-bench", revision: 2 },
    { id: "p21-swimmer", revision: 1 },
  ];
  const item = (id: string, revision: number, answered = true) => ({ ref: { id, revision }, ...(answered && { attempt: { correct: true } }) });

  it("counts only answers whose question has moved on or been withdrawn", () => {
    const sets = [
      { items: [item("p21-bench", 1), item("p21-swimmer", 1), item("p21-bench", 2)] },
      // Not answered, so nothing was marked. And a question that is no longer served at all.
      { items: [item("p21-bench", 1, false), item("p21-gone", 1), item("p21-bench", 1)] },
    ];
    expect(olderAnswers(sets, current)).toEqual({ answers: 3, questions: ["p21-bench r1", "p21-gone r1"] });
    expect(olderAnswers([], current)).toEqual({ answers: 0, questions: [] });
    expect(olderAnswers([{ items: [item("p21-bench", 2)] }], current)).toEqual({ answers: 0, questions: [] });
  });

  it("is something to check, never a silent pass", () => {
    expect(run().find("older-versions").status).toBe("pass");
    const old = run((f) => (f.older = { answers: 2, questions: ["p21-bench r1"] })).find("older-versions");
    expect(old).toMatchObject({ status: "warn", detail: expect.stringContaining("p21-bench r1") });
    expect(old.detail).toContain("Don’t count them with new answers");
  });
});

describe("withdrawing this browser's reports", () => {
  const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("counts a report as gone only when the site says it read back nothing", async () => {
    expect(await sendWithdrawal("a", answer(200, { ok: true, removed: 1, gone: true }))).toBe(true);
    expect(await sendWithdrawal("a", answer(200, { ok: true, removed: 0, gone: true }))).toBe(true);
    // The answer the route gave before this change, an error, and anything unclear.
    expect(await sendWithdrawal("a", answer(200, { ok: true }))).toBe(false);
    expect(await sendWithdrawal("a", answer(200, { gone: "true" }))).toBe(false);
    expect(await sendWithdrawal("a", answer(500, { gone: false }))).toBe(false);
    expect(await sendWithdrawal("a", answer(429, {}))).toBe(false);
    expect(await sendWithdrawal("a", (async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch)).toBe(false);
  });

  it("sends one delete for each report, by its ID and nothing else", async () => {
    const calls: [string, RequestInit][] = [];
    const request = (async (url: string, init: RequestInit) => (calls.push([url, init]), new Response('{"gone":true}'))) as unknown as typeof fetch;
    await withdrawReports(["a", "b"], (id) => sendWithdrawal(id, request));
    expect(calls.map(([url, init]) => [url, init.method, init.body])).toEqual([
      ["/api/learn/reports", "DELETE", '{"id":"a"}'],
      ["/api/learn/reports", "DELETE", '{"id":"b"}'],
    ]);
  });

  it("keeps apart what went and what didn't when the connection drops part-way", async () => {
    let online = true;
    const send = async (id: string) => {
      if (id === "b") online = false;
      if (!online) throw new TypeError("Failed to fetch");
      return true;
    };
    expect(await withdrawReports(["a", "b", "c"], send)).toEqual({ gone: ["a"], failed: ["b", "c"] });
    // Trying again once the site is back finishes the job.
    expect(await withdrawReports(["b", "c"], async () => true)).toEqual({ gone: ["b", "c"], failed: [] });
    expect(await withdrawReports([], send)).toEqual({ gone: [], failed: [] });
  });
});
