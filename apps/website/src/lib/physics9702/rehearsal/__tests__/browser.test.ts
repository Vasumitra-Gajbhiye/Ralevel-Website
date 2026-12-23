import { describe, expect, it } from "vitest";
import { browserChecks, isProfileCode, profileCode, olderAnswers, removeStudyData, sendWithdrawals, withdrawReports, type BrowserFacts, type RemovalSteps } from "../browser";

const clean = (): BrowserFacts => ({
  storage: true,
  signedIn: false,
  guest: { answers: 0, sets: 0, read: 0, pages: 0, saved: 0 },
  entries: 0,
  waiting: 0,
  clockDays: 0,
  reporting: { live: false, reason: "pilot-rehearsal", started: false },
  server: { database: "ralevel_pilot", rehearsal: true, analytics: { live: false, reason: "pilot-rehearsal" }, redis: false, reports: "off", accountsClosed: true },
  receipts: 0,
  unsent: 0,
  receiptsReadable: true,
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
    expect(sent).toMatchObject({ status: "warn", detail: expect.stringContaining("holds 2 receipts for reports it sent") });
    expect(sent.detail).toContain("withdraws them first");
    // One whose request had no answer is counted, and said to be uncertain.
    expect(run((f) => ((f.receipts = 1), (f.unsent = 1))).find("reports").detail).toContain("1 never had an answer from the site, so it may or may not have been stored");
  });

  it("stops when the browser can't read its own receipts", () => {
    const row = run((f) => (f.receiptsReadable = false)).find("reports");
    expect(row).toMatchObject({ status: "fail", detail: expect.stringContaining("pnpm pilot:reports") });
  });

  it("says what an earlier session left behind", () => {
    const { find } = run((f) => {
      f.guest = { answers: 5, sets: 1, read: 1, pages: 2, saved: 0 };
      f.entries = 4;
    });
    expect(find("earlier-work")).toMatchObject({ status: "warn", detail: expect.stringContaining("5 answers, 1 practice set, 1 lesson done, 2 pages ticked off") });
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

  it("counts a report as gone only when the site names it after reading back nothing", async () => {
    expect(await sendWithdrawals(["a", "b"], answer(200, { ok: true, removed: 1, gone: ["a", "b"], left: [] }))).toEqual(["a", "b"]);
    expect(await sendWithdrawals(["a", "b"], answer(200, { ok: false, gone: ["a"], left: ["b"] }))).toEqual(["a"]);
    // The answer for one report, an error, and anything unclear, are none of them a confirmation.
    expect(await sendWithdrawals(["a"], answer(200, { ok: true, gone: true }))).toEqual([]);
    expect(await sendWithdrawals(["a"], answer(200, { ok: true }))).toEqual([]);
    expect(await sendWithdrawals(["a"], answer(200, { gone: [1, null] }))).toEqual([]);
    expect(await sendWithdrawals(["a"], answer(500, { gone: ["a"] }))).toEqual([]);
    expect(await sendWithdrawals(["a"], answer(429, {}))).toEqual([]);
    expect(await sendWithdrawals(["a"], (async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch)).toEqual([]);
  });

  it("asks for them by their IDs and nothing else, fifty at a time", async () => {
    const calls: [string, RequestInit][] = [];
    const request = (async (url: string, init: RequestInit) => (calls.push([url, init]), new Response(JSON.stringify({ gone: (JSON.parse(String(init.body)) as { ids: string[] }).ids })))) as unknown as typeof fetch;
    const many = Array.from({ length: 120 }, (_, n) => `id-${n}`);
    expect(await withdrawReports(many, (ids) => sendWithdrawals(ids, request))).toEqual({ gone: many, failed: [] });
    expect(calls.map(([url, init]) => [url, init.method, (JSON.parse(String(init.body)) as { ids: string[] }).ids.length])).toEqual([
      ["/api/learn/reports", "DELETE", 50],
      ["/api/learn/reports", "DELETE", 50],
      ["/api/learn/reports", "DELETE", 20],
    ]);
    expect(Object.keys(JSON.parse(String(calls[0][1].body)) as object)).toEqual(["ids"]);
  });

  it("never counts a report the site did not name, or one it named that was not asked about", async () => {
    expect(await withdrawReports(["a", "b", "c"], async () => ["a", "z"])).toEqual({ gone: ["a"], failed: ["b", "c"] });
    expect(await withdrawReports(["a", "A"], async (ids) => ids)).toEqual({ gone: ["a"], failed: [] });
    expect(await withdrawReports(["a"], async () => "a" as unknown as string[])).toEqual({ gone: [], failed: ["a"] });
  });

  it("keeps apart what went and what didn't when the connection drops part-way", async () => {
    const many = Array.from({ length: 70 }, (_, n) => `id-${n}`);
    let calls = 0;
    const send = async (ids: string[]) => {
      if (++calls > 1) throw new TypeError("Failed to fetch");
      return ids;
    };
    expect(await withdrawReports(many, send)).toEqual({ gone: many.slice(0, 50), failed: many.slice(50) });
    // Trying again once the site is back finishes the job.
    expect(await withdrawReports(many.slice(50), async (ids) => ids)).toEqual({ gone: many.slice(50), failed: [] });
    expect(await withdrawReports([], send)).toEqual({ gone: [], failed: [] });
  });
});

describe("removing this browser's study data", () => {
  /** A browser holding these receipts and some study work, and a site that may be unreachable. */
  const browser = (held: string[], site: { online: boolean; refuse?: string[] } = { online: true }) => {
    const state = { receipts: [...held], work: 3, readable: true, stuck: [] as string[], asked: [] as string[][], cleared: 0 };
    const steps: RemovalSteps = {
      receipts: () => ({ readable: state.readable, list: state.receipts.map((id) => ({ id })) }),
      drop: (id) => {
        if (state.stuck.includes(id)) return false;
        state.receipts = state.receipts.filter((r) => r !== id);
        return true;
      },
      send: async (ids) => {
        state.asked.push(ids);
        if (!site.online) throw new TypeError("Failed to fetch");
        return ids.filter((id) => !site.refuse?.includes(id));
      },
      clear: () => {
        state.cleared++;
        state.work = 0;
      },
    };
    return { state, steps, site };
  };
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`);

  it("withdraws every report first, however many, and only then empties the browser", async () => {
    const b = browser(ids(51));
    expect(await removeStudyData(b.steps)).toEqual({ kind: "removed", withdrawn: 51 });
    expect(b.state.asked.flat()).toEqual(ids(51));
    expect(b.state).toMatchObject({ receipts: [], work: 0 });
  });

  it("removes nothing while the site can't be reached, and finishes when it is back", async () => {
    const b = browser(ids(3), { online: false });
    expect(await removeStudyData(b.steps)).toEqual({ kind: "kept", withdrawn: 0, left: ids(3) });
    expect(b.state).toMatchObject({ receipts: ids(3), work: 3, cleared: 0 });
    b.site.online = true;
    expect(await removeStudyData(b.steps)).toEqual({ kind: "removed", withdrawn: 3 });
    expect(b.state.work).toBe(0);
  });

  it("after a partial withdrawal keeps the work and exactly the receipts still needed", async () => {
    const b = browser(ids(4), { online: true, refuse: ["id-1", "id-3"] });
    expect(await removeStudyData(b.steps)).toEqual({ kind: "kept", withdrawn: 2, left: ["id-1", "id-3"] });
    expect(b.state).toMatchObject({ receipts: ["id-1", "id-3"], work: 3, cleared: 0 });
    b.site.refuse = [];
    expect(await removeStudyData(b.steps)).toEqual({ kind: "removed", withdrawn: 2 });
  });

  it("removes nothing when the receipts can't be read", async () => {
    const b = browser(ids(2));
    b.state.readable = false;
    expect(await removeStudyData(b.steps)).toEqual({ kind: "unreadable" });
    expect(b.state).toMatchObject({ work: 3, cleared: 0, asked: [] });
  });

  it("keeps the work when a receipt is confirmed gone but the browser won't let go of it", async () => {
    const b = browser(ids(2));
    b.state.stuck = ["id-1"];
    expect(await removeStudyData(b.steps)).toEqual({ kind: "kept", withdrawn: 1, left: ["id-1"] });
    expect(b.state.work).toBe(3);
  });

  it("withdraws a report another tab sent while it was running, before saying anything is removed", async () => {
    const b = browser(ids(1));
    const clear = b.steps.clear;
    // The other tab's receipt appears at the last moment. Clearing never touches receipts.
    b.steps.clear = () => {
      clear();
      if (b.state.cleared === 1) b.state.receipts.push("late");
    };
    expect(await removeStudyData(b.steps)).toEqual({ kind: "removed", withdrawn: 2 });
    expect(b.state.asked).toEqual([["id-0"], ["late"]]);
    expect(b.state.receipts).toEqual([]);
  });

  it("gives up as kept, never as removed, if receipts keep appearing", async () => {
    const b = browser(ids(1));
    let n = 0;
    const send = b.steps.send;
    b.steps.send = async (list) => {
      b.state.receipts.push(`more-${n++}`);
      return send(list);
    };
    const out = await removeStudyData(b.steps);
    expect(out.kind).toBe("kept");
    expect(b.state.work).toBe(3);
  });

  it("with nothing to withdraw just empties the browser", async () => {
    const b = browser([]);
    expect(await removeStudyData(b.steps)).toEqual({ kind: "removed", withdrawn: 0 });
    expect(b.state).toMatchObject({ work: 0, asked: [] });
  });
});
