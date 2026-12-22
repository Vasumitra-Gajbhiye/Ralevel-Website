import { describe, expect, it } from "vitest";
import { dropReceipt, keepReceipt, MAX_RECEIPTS, pageReportMode, readReceipts, RECEIPTS_KEY, reportMode, type Receipt } from "../report-policy";

const REHEARSAL = "mongodb://127.0.0.1:27028/ralevel_pilot_wave1";

const memory = (fail = false) => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (fail) throw new Error("full");
      map.set(k, v);
    },
    removeItem: (k: string) => void map.delete(k),
  };
};
const receipt = (n: number, extra: Partial<Receipt> = {}): Receipt => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, section: "motion-graphs", at: n, ...extra });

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
    expect(keepReceipt(receipt(1, { question: "p21-robot" }), store)).toBe(true);
    expect(readReceipts(store)).toEqual([receipt(1, { question: "p21-robot" })]);
    expect(store.map.get(RECEIPTS_KEY)).not.toContain("note");
  });

  it("holds one line for one report, and drops only the one named", () => {
    const store = memory();
    keepReceipt(receipt(1), store);
    keepReceipt(receipt(2), store);
    keepReceipt(receipt(1), store);
    expect(readReceipts(store).map((r) => r.at)).toEqual([2, 1]);
    expect(dropReceipt(receipt(2).id, store)).toBe(true);
    expect(readReceipts(store)).toEqual([receipt(1)]);
    dropReceipt(receipt(1).id, store);
    // Nothing is left behind once the last one goes.
    expect(store.map.has(RECEIPTS_KEY)).toBe(false);
  });

  it("says so when the browser won't keep one", () => {
    expect(keepReceipt(receipt(1), memory(true))).toBe(false);
    expect(keepReceipt(receipt(1), null)).toBe(false);
  });

  it("ignores anything that is not a receipt it wrote", () => {
    const store = memory();
    store.map.set(RECEIPTS_KEY, JSON.stringify([receipt(1), { id: "x", section: "a", at: 1 }, { id: receipt(2).id, section: "s".repeat(61), at: 1 }, null, 4]));
    expect(readReceipts(store)).toEqual([receipt(1)]);
    store.map.set(RECEIPTS_KEY, "{not json");
    expect(readReceipts(store)).toEqual([]);
    store.map.set(RECEIPTS_KEY, '{"a":1}');
    expect(readReceipts(store)).toEqual([]);
  });

  it("keeps the newest when there are too many", () => {
    const store = memory();
    for (let n = 1; n <= MAX_RECEIPTS + 3; n++) keepReceipt(receipt(n), store);
    const kept = readReceipts(store);
    expect(kept).toHaveLength(MAX_RECEIPTS);
    expect(kept[0].at).toBe(4);
  });
});
