import { describe, expect, it } from "vitest";
import { dropReceipt, isReceiptKey, loadReceipts, markSent, MAX_RECEIPTS, openReceipt, pageReportMode, readReceipts, RECEIPT_PREFIX, RECEIPTS_KEY, reportMode } from "../report-policy";
import { memory, receipt, uuid } from "./receipt-store";

const REHEARSAL = "mongodb://127.0.0.1:27028/ralevel_pilot_wave1";

describe("whether a report may be stored", () => {
  it("is off in a rehearsal unless receipts were asked for on purpose", () => {
    expect(reportMode({ MONGODB_URI: REHEARSAL })).toBe("off");
    expect(reportMode({ MONGODB_URI: REHEARSAL, PILOT_REPORTS: "receipts" })).toBe("receipts");
    // A misspelt or stronger-sounding setting never turns storage on.
    for (const value of ["on", "true", "1", "Receipts", "receipt", "", " "]) {
      expect(reportMode({ MONGODB_URI: REHEARSAL, PILOT_REPORTS: value }), value).toBe("off");
    }
    expect(reportMode({ MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_pilot", PILOT_REPORTS: " receipts " })).toBe("receipts");
  });

  it("changes nothing outside a rehearsal, and can still be switched off there", () => {
    expect(reportMode({})).toBe("on");
    expect(reportMode({ MONGODB_URI: "mongodb://127.0.0.1:27027/ralevel_dev" })).toBe("on");
    expect(reportMode({ MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_test", PILOT_REPORTS: "nonsense" })).toBe("on");
    expect(reportMode({ MONGODB_URI: "mongodb://127.0.0.1:27027/ralevel_dev", PILOT_REPORTS: "off" })).toBe("off");
    expect(reportMode({ MONGODB_URI: "mongodb://127.0.0.1:27027/ralevel_dev", PILOT_REPORTS: "receipts" })).toBe("receipts");
  });

  it("gives the page the same three answers and nothing else", () => {
    expect(pageReportMode("off")).toBe("off");
    expect(pageReportMode("receipts")).toBe("receipts");
    for (const value of [undefined, "", "on", "OFF"]) expect(pageReportMode(value)).toBe("on");
  });
});

describe("receipts in this browser", () => {
  it("keeps the ID, the place and the time, and never a note", () => {
    const store = memory();
    expect(openReceipt(receipt(1, { question: "p21-robot" }), store)).toBe("kept");
    expect(readReceipts(store)).toEqual([{ ...receipt(1, { question: "p21-robot" }), sent: false }]);
    expect([...store.map.keys()]).toEqual([RECEIPT_PREFIX + uuid(1)]);
    expect([...store.map.values()].join()).not.toContain("note");
    expect(markSent(uuid(1), store)).toBe(true);
    expect(readReceipts(store)[0].sent).toBe(true);
  });

  it("holds one entry for one report, and drops only the one named", () => {
    const store = memory();
    openReceipt(receipt(1), store);
    openReceipt(receipt(2), store);
    openReceipt(receipt(1), store);
    expect(readReceipts(store).map((r) => r.at)).toEqual([1, 2]);
    expect(dropReceipt(uuid(2), store)).toBe(true);
    expect(readReceipts(store).map((r) => r.id)).toEqual([uuid(1)]);
    expect(dropReceipt(uuid(1), store)).toBe(true);
    expect(store.map.size).toBe(0);
    // Dropping one that was never there is still "not here".
    expect(dropReceipt(uuid(9), store)).toBe(true);
  });

  // The defect: the 51st receipt was reported as kept while the oldest was thrown away.
  it("never drops a receipt to make room: the report past the limit is refused, and every earlier one is still there", () => {
    const store = memory();
    const answers = Array.from({ length: MAX_RECEIPTS + 1 }, (_, n) => openReceipt(receipt(n + 1), store));
    expect(answers.slice(0, MAX_RECEIPTS).every((a) => a === "kept")).toBe(true);
    expect(answers[MAX_RECEIPTS]).toBe("full");
    const kept = readReceipts(store).map((r) => r.id);
    expect(kept).toHaveLength(MAX_RECEIPTS);
    expect(kept).toContain(uuid(1));
    expect(kept).not.toContain(uuid(MAX_RECEIPTS + 1));
    // Writing an existing one again is not a new receipt, and one withdrawn makes room for one more.
    expect(openReceipt(receipt(1), store)).toBe("kept");
    dropReceipt(uuid(7), store);
    expect(openReceipt(receipt(MAX_RECEIPTS + 1), store)).toBe("kept");
    expect(readReceipts(store)).toHaveLength(MAX_RECEIPTS);
  });

  it("says so when the browser won't keep one, in every way storage can fail", () => {
    expect(openReceipt(receipt(1), memory({ failSet: true }))).toBe("refused");
    expect(openReceipt(receipt(1), null)).toBe("refused");
    // Storage that accepts the write and then doesn't have it (some private modes).
    expect(openReceipt(receipt(1), memory({ forget: true }))).toBe("refused");
    expect(openReceipt(receipt(1), memory({ failGet: true }))).toBe("refused");
    expect(openReceipt({ ...receipt(1), id: "not-an-id" }, memory())).toBe("refused");
    expect(loadReceipts(null)).toEqual({ readable: false, list: [] });
    expect(loadReceipts(memory({ failGet: true }))).toEqual({ readable: false, list: [] });
  });

  it("two tabs writing at once lose nothing, because no list is shared", () => {
    const store = memory();
    // Each tab reads what is there, then writes: with one shared list the second write would undo the first.
    const before = [readReceipts(store), readReceipts(store)];
    expect(before).toEqual([[], []]);
    expect(openReceipt(receipt(1), store)).toBe("kept");
    expect(openReceipt(receipt(2), store)).toBe("kept");
    // One tab withdraws its own while the other writes a third.
    dropReceipt(uuid(1), store);
    openReceipt(receipt(3), store);
    expect(readReceipts(store).map((r) => r.id)).toEqual([uuid(2), uuid(3)]);
  });

  it("still names the report when an entry's details are damaged", () => {
    const store = memory();
    store.map.set(RECEIPT_PREFIX + uuid(1), "{not json");
    store.map.set(RECEIPT_PREFIX + uuid(2), JSON.stringify({ section: 5, at: "x" }));
    store.map.set(RECEIPT_PREFIX + uuid(3), "null");
    expect(loadReceipts(store)).toEqual({ readable: true, list: [uuid(1), uuid(2), uuid(3)].map((id) => ({ id, section: "", at: 0, sent: true })) });
    // An entry under the receipts' name that names no report means something was lost: say so, and store nothing new.
    store.map.set(RECEIPT_PREFIX + "garbage", "{}");
    expect(loadReceipts(store).readable).toBe(false);
    expect(openReceipt(receipt(4), store)).toBe("refused");
  });

  it("reads and withdraws the single list an earlier version kept, and flags one it can't read", () => {
    const store = memory();
    store.map.set(RECEIPTS_KEY, JSON.stringify([{ id: uuid(1), section: "motion-graphs", at: 5 }, { id: uuid(2), section: "s".repeat(80), at: 6 }]));
    openReceipt(receipt(3), store);
    expect(loadReceipts(store)).toMatchObject({ readable: true, list: [{ id: uuid(3) }, { id: uuid(1), sent: true }, { id: uuid(2), section: "s".repeat(60) }] });
    expect(dropReceipt(uuid(1), store)).toBe(true);
    expect(JSON.parse(store.map.get(RECEIPTS_KEY)!)).toMatchObject([{ id: uuid(2) }]);
    expect(dropReceipt(uuid(2), store)).toBe(true);
    expect(store.map.has(RECEIPTS_KEY)).toBe(false);

    for (const damaged of ["{not json", '{"a":1}', JSON.stringify([{ id: uuid(1) }, { id: "x" }]), JSON.stringify([null])]) {
      store.map.set(RECEIPTS_KEY, damaged);
      expect(loadReceipts(store).readable, damaged).toBe(false);
    }
    // What can be named is still listed, so it can still be withdrawn.
    store.map.set(RECEIPTS_KEY, JSON.stringify([{ id: uuid(1) }, { id: "x" }]));
    expect(loadReceipts(store).list.map((r) => r.id)).toContain(uuid(1));
  });

  it("knows its own entries, so emptying the browser can leave them until the site confirms", () => {
    expect(isReceiptKey(RECEIPTS_KEY)).toBe(true);
    expect(isReceiptKey(RECEIPT_PREFIX + uuid(1))).toBe(true);
    expect(isReceiptKey("ralevel.practiceLog")).toBe(false);
  });
});
