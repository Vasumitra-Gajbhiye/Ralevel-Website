import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pageOp, readOp, placeOp, reading, saved, saveOp, fakeBrowser } from "./helpers";
import { opKey, type SyncOp } from "../sync-types";

type Outbox = typeof import("../outbox");
let outbox: Outbox;
let browser: ReturnType<typeof fakeBrowser>;

beforeEach(async () => {
  // The queue's fallback is held in the module, so each test starts from a fresh one.
  vi.resetModules();
  browser = fakeBrowser();
  outbox = await import("../outbox");
});
afterEach(() => vi.unstubAllGlobals());

const attempt = (submission: string, at = 1): SyncOp => ({
  type: "attempt",
  course: "cambridge/physics/9702/2025-2027",
  submission,
  set: "set-1",
  id: "p21-cyclist",
  revision: 1,
  answer: { text: "5", unit: "m/s" },
  hint: false,
  at,
});

describe("opKey", () => {
  it("names the thing a change is about", () => {
    expect(opKey(attempt("s1"))).toBe("attempt:s1");
    expect(opKey(readOp("2.1", true, 1))).toBe("read:cambridge/physics/9702/2.1");
    expect(opKey(placeOp(null, 1))).toBe("place:cambridge/physics/9702");
    expect(opKey(saveOp(saved(), true, 1))).toBe("save:cambridge/physics/9702/2025-2027/2.1#motion-graphs");
  });

  it("is the same for a change and the opposite change, and differs between things", () => {
    expect(opKey(readOp("2.1", true, 1))).toBe(opKey(readOp("2.1", false, 9)));
    expect(opKey(readOp("2.1", true, 1))).not.toBe(opKey(readOp("2.2", true, 1)));
    expect(opKey(pageOp("one", true, 1))).toBe(opKey(pageOp("one", false, 9)));
    expect(opKey(pageOp("one", true, 1))).not.toBe(opKey(pageOp("two", true, 1)));
    expect(opKey(saveOp(saved(), true, 1))).not.toBe(opKey(saveOp(saved({ section: "free-fall" }), true, 1)));
    expect(opKey(saveOp(saved(), true, 1))).not.toBe(opKey(saveOp(saved({ course: "cambridge/physics/9702/2028-2030" }), true, 1)));
    expect(opKey(attempt("a"))).not.toBe(opKey(attempt("b")));
  });
});

describe("the queue of changes", () => {
  it("keeps only the newest change about each thing", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1), readOp("2.1", false, 2));
    outbox.enqueue("u1", readOp("2.1", true, 3));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 3)]);
    outbox.enqueue("u1", placeOp(reading({ at: 1 }), 1));
    outbox.enqueue("u1", placeOp(reading({ at: 5 }), 5));
    expect(outbox.waiting("u1").filter((op) => op.type === "place")).toEqual([placeOp(reading({ at: 5 }), 5)]);
    outbox.enqueue("u1", saveOp(saved(), true, 1), saveOp(saved(), false, 2));
    expect(outbox.waiting("u1").filter((op) => op.type === "save")).toEqual([saveOp(saved(), false, 2)]);
  });

  it("keeps changes about different things side by side", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1), readOp("2.2", true, 1), attempt("a"), attempt("b"), saveOp(saved(), true, 1));
    expect(outbox.waiting("u1")).toHaveLength(5);
  });

  it("lets the last change given win, so callers give them in the order they happened", () => {
    outbox.enqueue("u1", readOp("2.1", false, 9), readOp("2.1", true, 1));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
  });

  it("tells the page, once, when there is something to send", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1), readOp("2.2", true, 1));
    expect(browser.events).toEqual([outbox.OUTBOX_EVENT]);
  });

  it("queues nothing for a guest, and says nothing", () => {
    outbox.enqueue(null, readOp("2.1", true, 1));
    expect(browser.data.size).toBe(0);
    expect(browser.events).toEqual([]);
  });

  it("queues nothing for no changes", () => {
    outbox.enqueue("u1");
    expect(browser.data.size).toBe(0);
    expect(browser.events).toEqual([]);
    expect(outbox.waiting("u1")).toEqual([]);
  });

  it("survives a reload, because it is on the device", async () => {
    outbox.enqueue("u1", readOp("2.1", true, 1));
    vi.resetModules();
    const reloaded = await import("../outbox");
    expect(reloaded.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
  });

  it("starts empty from storage that is missing, broken or the wrong shape", () => {
    for (const bad of ["{", "null", "[]", '"x"', "7"]) {
      browser.data.set("ralevel.studyOutbox.u1", bad);
      expect(outbox.waiting("u1"), bad).toEqual([]);
    }
    browser.data.set("ralevel.studyOutbox.u1", "{");
    outbox.enqueue("u1", readOp("2.1", true, 1));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
  });
});

describe("settling what was sent", () => {
  it("takes off what the server has", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1), readOp("2.2", true, 1));
    outbox.settle("u1", [readOp("2.1", true, 1)]);
    expect(outbox.waiting("u1")).toEqual([readOp("2.2", true, 1)]);
    outbox.settle("u1", [readOp("2.2", true, 1)]);
    expect(outbox.waiting("u1")).toEqual([]);
  });

  it("keeps a change made since it was sent", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1));
    const sent = outbox.waiting("u1");
    outbox.enqueue("u1", readOp("2.1", false, 2));
    outbox.settle("u1", sent);
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", false, 2)]);
  });

  it("keeps a change that looks the same but has since moved on in any field", () => {
    outbox.enqueue("u1", placeOp(reading({ at: 1 }), 1));
    const sent = outbox.waiting("u1");
    outbox.enqueue("u1", placeOp(reading({ at: 1, section: "Free fall" }), 1));
    outbox.settle("u1", sent);
    expect(outbox.waiting("u1")).toHaveLength(1);
  });

  it("settles twice, or something never queued, without harm", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1));
    outbox.settle("u1", [readOp("2.1", true, 1), readOp("9.9", true, 1)]);
    outbox.settle("u1", [readOp("2.1", true, 1)]);
    expect(outbox.waiting("u1")).toEqual([]);
    outbox.settle("u1", []);
    expect(outbox.waiting("u1")).toEqual([]);
  });

  it("settles only the owner who sent", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1));
    outbox.enqueue("u2", readOp("2.1", true, 1));
    outbox.settle("u1", [readOp("2.1", true, 1)]);
    expect(outbox.waiting("u1")).toEqual([]);
    expect(outbox.waiting("u2")).toEqual([readOp("2.1", true, 1)]);
  });
});

describe("a change the server can't read", () => {
  it("leaves the queue and is remembered for that student only", () => {
    const [bad, good] = [readOp("2.1", true, 1), readOp("2.2", true, 1)];
    outbox.enqueue("u1", bad, good);
    outbox.refuse("u1", bad);
    expect(outbox.waiting("u1")).toEqual([good]);
    expect(outbox.wasRefused("u1", bad)).toBe(true);
    expect(outbox.wasRefused("u1", good)).toBe(false);
    expect(outbox.wasRefused("u2", bad)).toBe(false);
  });
});

describe("two students, and a guest, on one browser", () => {
  it("never see each other's queue", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1));
    outbox.enqueue("u2", readOp("2.2", true, 1), attempt("x"));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
    expect(outbox.waiting("u2")).toHaveLength(2);
    expect(outbox.waiting("u3")).toEqual([]);
    expect([...browser.data.keys()].sort()).toEqual(["ralevel.studyOutbox.u1", "ralevel.studyOutbox.u2"]);
  });

  it("keeps what each queued even when they are the same change", () => {
    outbox.enqueue("u1", readOp("2.1", true, 1));
    outbox.enqueue("u2", readOp("2.1", false, 2));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
    expect(outbox.waiting("u2")).toEqual([readOp("2.1", false, 2)]);
  });
});

describe("when the browser refuses to store", () => {
  it("holds the queue in memory instead", () => {
    browser.state.throwOnSet = true;
    expect(() => outbox.enqueue("u1", readOp("2.1", true, 1))).not.toThrow();
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
    expect(browser.data.size).toBe(0);
    outbox.enqueue("u1", readOp("2.1", false, 2), readOp("2.2", true, 2));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", false, 2), readOp("2.2", true, 2)]);
  });

  it("settles from memory too", () => {
    browser.state.throwOnSet = true;
    outbox.enqueue("u1", readOp("2.1", true, 1), readOp("2.2", true, 1));
    outbox.settle("u1", [readOp("2.1", true, 1)]);
    expect(outbox.waiting("u1")).toEqual([readOp("2.2", true, 1)]);
  });

  it("moves back to storage when it works again", () => {
    browser.state.throwOnSet = true;
    outbox.enqueue("u1", readOp("2.1", true, 1));
    browser.state.throwOnSet = false;
    outbox.enqueue("u1", readOp("2.2", true, 2));
    expect(JSON.parse(browser.data.get("ralevel.studyOutbox.u1")!)).toHaveProperty(["read:cambridge/physics/9702/2.1"]);
    expect(outbox.waiting("u1")).toHaveLength(2);
  });

  it("keeps each owner's memory queue apart", () => {
    browser.state.throwOnSet = true;
    outbox.enqueue("u1", readOp("2.1", true, 1));
    outbox.enqueue("u2", readOp("2.2", true, 1));
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
    expect(outbox.waiting("u2")).toEqual([readOp("2.2", true, 1)]);
  });

  it("reads as empty, and still queues, when it can't read either", () => {
    browser.state.throwOnGet = true;
    browser.state.throwOnSet = true;
    expect(outbox.waiting("u1")).toEqual([]);
    expect(() => outbox.enqueue("u1", readOp("2.1", true, 1))).not.toThrow();
    expect(outbox.waiting("u1")).toEqual([readOp("2.1", true, 1)]);
  });
});
