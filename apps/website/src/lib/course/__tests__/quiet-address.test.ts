// Phase 7.5.6b: a lesson following the reader's place must never cancel a link that is still loading.
import { afterEach, describe, expect, it, vi } from "vitest";
import { replaceAddressQuietly } from "../quiet-address";

afterEach(() => vi.unstubAllGlobals());

describe("writing the section into the address", () => {
  function browser() {
    const native: { state: unknown; url: string }[] = [];
    class History {
      state: unknown = { __NA: true, tree: ["kept"] };
      replaceState(state: unknown, _unused: string, url: string) {
        native.push({ state, url });
      }
    }
    const history = new History();
    // What the router does: it puts its own function on the history object itself.
    const router = vi.fn();
    Object.defineProperty(history, "replaceState", { value: router, writable: true });
    vi.stubGlobal("History", History);
    vi.stubGlobal("window", { history });
    return { native, router, history };
  }

  it("goes straight to the browser, so the router starts nothing and cancels nothing", () => {
    const { native, router } = browser();
    replaceAddressQuietly("/learn/x#motion-graphs");
    expect(router).not.toHaveBeenCalled();
    expect(native).toHaveLength(1);
    expect(native[0].url).toBe("/learn/x#motion-graphs");
  });

  it("keeps what the router stored in the entry, so Back and Forward still restore the page", () => {
    const { native, history } = browser();
    replaceAddressQuietly("/learn/x#equations");
    expect(native[0].state).toBe(history.state);
    expect(native[0].state).toEqual({ __NA: true, tree: ["kept"] });
  });
});
