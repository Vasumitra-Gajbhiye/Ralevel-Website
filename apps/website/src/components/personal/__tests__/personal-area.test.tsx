import { createElement } from "react";
import { renderToString } from "react-dom/server";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isLoaded: false, userId: undefined }) }));

const { default: DueCards } = await import("@/components/flashcards/DueCards");
const html = renderToString(createElement(DueCards, null, "Deck library"));

/** Runs the script in the page the way a browser with these cookies would. */
function held(cookie: string) {
  const parent = { dataset: {} as Record<string, string> };
  const script = /<script>(.*?)<\/script>/.exec(html)![1];
  vm.runInNewContext(script, { document: { cookie, currentScript: { parentElement: parent } } });
  return parent.dataset.personal === "wait";
}

describe("a page built once for everyone", () => {
  it("is sent whole, with nothing waiting and nothing personal", () => {
    expect(html).toContain('data-personal="shared"');
    expect(html).toContain("Deck library");
    expect(html).not.toContain("due for review");
  });

  it("holds the place of a signed-in student's part, and never makes a guest wait", () => {
    expect(held("theme=dark; __client_uat=1767000000")).toBe(true);
    expect(held("__client_uat_Ab1-_x=1767000000; __client_uat=0")).toBe(true);
    expect(held("")).toBe(false);
    expect(held("__client_uat=0; other=__client_uat=5")).toBe(false);
  });
});
