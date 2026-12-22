import { describe, expect, it } from "vitest";
import { MAX_RECEIPTS, openReceipt, readReceipts } from "../report-policy";
import { sendReport } from "../report-send";
import { memory, receipt, uuid } from "./receipt-store";

type Call = { method: string; body: Record<string, unknown> };

/** A site that answers each request from a script, and remembers what it was asked. */
function site(script: (call: Call, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const request = (async (_url: string, init: RequestInit) => {
    const call = { method: String(init.method), body: JSON.parse(String(init.body)) as Record<string, unknown> };
    calls.push(call);
    return script(call, calls.length);
  }) as unknown as typeof fetch;
  return { calls, request };
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const REPORT = { course: "c", topicId: "2.1", section: "motion-graphs", revision: 1, view: "full", category: "typo", note: "A synthetic note" };
const ids = (...n: number[]) => {
  const list = n.map(uuid);
  return () => list.shift() ?? null;
};

describe("sending a report in a rehearsal", () => {
  it("writes the receipt before anything is sent, and the request carries that ID", async () => {
    const store = memory();
    const seen: unknown[] = [];
    const { calls, request } = site((call) => {
      // What this browser held at the moment the site was asked.
      seen.push(readReceipts(store).map((r) => [r.id, r.sent]));
      return json(201, { id: call.body.id });
    });
    const result = await sendReport(REPORT, { receipts: true, pending: null, store, request, newId: ids(1), now: () => 7 });
    expect(result).toEqual({ kind: "sent", id: uuid(1), kept: true });
    expect(seen).toEqual([[[uuid(1), false]]]);
    expect(calls).toEqual([{ method: "POST", body: { ...REPORT, id: uuid(1) } }]);
    expect(readReceipts(store)).toEqual([{ id: uuid(1), section: "motion-graphs", at: 7, sent: true }]);
    // The receipt holds where and when, never what was typed.
    expect([...store.map.values()].join()).not.toContain("synthetic");
  });

  it("sends nothing when the browser can't keep a receipt", async () => {
    for (const faults of [{ failSet: true }, { forget: true }, { failGet: true }]) {
      const { calls, request } = site(() => json(201, {}));
      expect(await sendReport(REPORT, { receipts: true, pending: null, store: memory(faults), request, newId: ids(1) })).toEqual({ kind: "no-receipt" });
      expect(calls, JSON.stringify(faults)).toEqual([]);
    }
    const { calls, request } = site(() => json(201, {}));
    expect(await sendReport(REPORT, { receipts: true, pending: null, store: null, request, newId: ids(1) })).toEqual({ kind: "no-receipt" });
    // No way to make an ID is the same: nothing leaves.
    expect(await sendReport(REPORT, { receipts: true, pending: null, store: memory(), request, newId: () => null })).toEqual({ kind: "no-receipt" });
    expect(calls).toEqual([]);
  });

  it("sends nothing past the limit, and every earlier receipt is still there", async () => {
    const store = memory();
    const { calls, request } = site((call) => json(201, { id: call.body.id }));
    const results = [];
    for (let n = 1; n <= MAX_RECEIPTS + 1; n++) results.push((await sendReport(REPORT, { receipts: true, pending: null, store, request, newId: ids(n), now: () => n })).kind);
    expect(results.filter((k) => k === "sent")).toHaveLength(MAX_RECEIPTS);
    expect(results[MAX_RECEIPTS]).toBe("full");
    expect(calls).toHaveLength(MAX_RECEIPTS);
    expect(readReceipts(store).map((r) => r.id)).toEqual(Array.from({ length: MAX_RECEIPTS }, (_, n) => uuid(n + 1)));
  });

  it("keeps the receipt when the site stores the report and the answer never arrives", async () => {
    const store = memory();
    const stored: unknown[] = [];
    const { request } = site((call) => {
      stored.push(call.body.id);
      throw new TypeError("network");
    });
    expect(await sendReport(REPORT, { receipts: true, pending: null, store, request, newId: ids(1) })).toEqual({ kind: "unsure", id: uuid(1) });
    expect(stored).toEqual([uuid(1)]);
    expect(readReceipts(store)).toMatchObject([{ id: uuid(1), sent: false }]);
  });

  it("keeps the receipt on a server error, a page of HTML, or an answer naming another report", async () => {
    for (const answer of [json(500, { error: "x" }), new Response("<html>", { status: 200 }), json(201, { id: uuid(9) }), json(201, {}), json(302, {}), json(408, {}), json(502, {})]) {
      const store = memory();
      const { request } = site(() => answer);
      expect(await sendReport(REPORT, { receipts: true, pending: null, store, request, newId: ids(1) })).toEqual({ kind: "unsure", id: uuid(1) });
      expect(readReceipts(store).map((r) => r.id)).toEqual([uuid(1)]);
    }
  });

  it("drops the receipt only when the site answered that it stored nothing", async () => {
    const cases: [Response, string][] = [
      [json(403, { code: "reports-off" }), "off"],
      [json(429, {}), "limit"],
      [json(409, { code: "withdrawn" }), "withdrawn"],
      [json(400, { error: "Invalid report" }), "error"],
      [json(404, {}), "error"],
    ];
    for (const [answer, kind] of cases) {
      const store = memory();
      const { request } = site(() => answer);
      expect((await sendReport(REPORT, { receipts: true, pending: null, store, request, newId: ids(1) })).kind).toBe(kind);
      expect(readReceipts(store), kind).toEqual([]);
    }
  });

  it("withdraws a try that had no answer before sending again, and sends nothing until that is confirmed", async () => {
    const store = memory();
    openReceipt(receipt(1), store);

    // Still offline: the earlier report can't be confirmed gone, so no second one is sent.
    let offline = site(() => {
      throw new TypeError("network");
    });
    expect(await sendReport(REPORT, { receipts: true, pending: uuid(1), store, request: offline.request, newId: ids(2) })).toEqual({ kind: "unsure", id: uuid(1) });
    expect(offline.calls.map((c) => c.method)).toEqual(["DELETE"]);
    expect(readReceipts(store).map((r) => r.id)).toEqual([uuid(1)]);

    // A vague answer is not a confirmation either.
    offline = site(() => json(200, { ok: true }));
    expect((await sendReport(REPORT, { receipts: true, pending: uuid(1), store, request: offline.request, newId: ids(2) })).kind).toBe("unsure");
    expect(offline.calls).toHaveLength(1);

    const back = site((call) => (call.method === "DELETE" ? json(200, { ok: true, removed: 1, gone: true }) : json(201, { id: call.body.id })));
    expect(await sendReport(REPORT, { receipts: true, pending: uuid(1), store, request: back.request, newId: ids(2) })).toEqual({ kind: "sent", id: uuid(2), kept: true });
    expect(back.calls.map((c) => [c.method, c.body.id])).toEqual([["DELETE", uuid(1)], ["POST", uuid(2)]]);
    expect(readReceipts(store).map((r) => r.id)).toEqual([uuid(2)]);
  });

  it("keeps the earlier receipt if the browser won't let go of it", async () => {
    const store = memory();
    openReceipt(receipt(1), store);
    store.faults.failRemove = true;
    const { calls, request } = site(() => json(200, { gone: true }));
    expect(await sendReport(REPORT, { receipts: true, pending: uuid(1), store, request, newId: ids(2) })).toEqual({ kind: "unsure", id: uuid(1) });
    expect(calls.map((c) => c.method)).toEqual(["DELETE"]);
  });
});

describe("sending a report outside a rehearsal", () => {
  it("is as it was: the site makes the ID and the browser keeps nothing", async () => {
    const store = memory();
    const { calls, request } = site(() => json(201, { id: uuid(5) }));
    expect(await sendReport(REPORT, { receipts: false, pending: null, store, request })).toEqual({ kind: "sent", id: uuid(5), kept: false });
    expect(calls[0].body).toEqual(REPORT);
    expect(store.map.size).toBe(0);
    const down = site(() => {
      throw new TypeError("network");
    });
    expect(await sendReport(REPORT, { receipts: false, pending: null, store, request: down.request })).toEqual({ kind: "error" });
  });
});
