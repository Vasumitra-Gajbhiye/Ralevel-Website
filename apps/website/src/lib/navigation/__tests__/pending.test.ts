import { describe, expect, it } from "vitest";
import { fullLoadTarget, pageOf } from "../pending";

const here = "https://ralevel.com/notes?q=waves#top";
const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
const link = (href: string, more = {}) => ({ href: new URL(href, here).href, target: "", download: false, ...more });

describe("pageOf", () => {
  it("keeps the path and search, and drops the part of the page", () => {
    expect(pageOf("/learn/x?view=quick#s1", here)).toBe("/learn/x?view=quick");
    expect(pageOf("#s1", here)).toBe("/notes?q=waves");
  });

  it("is null for another site or something that isn't an address", () => {
    expect(pageOf("https://discord.gg/x", here)).toBeNull();
    expect(pageOf("mailto:a@b.c", here)).toBeNull();
    expect(pageOf("http://", here)).toBeNull();
  });
});

describe("fullLoadTarget", () => {
  it("is the page a plain link loads in this tab", () => {
    expect(fullLoadTarget(click, link("/admin/team"), here)).toBe("/admin/team");
    expect(fullLoadTarget(click, link("/admin/team", { target: "_self" }), here)).toBe("/admin/team");
  });

  it.each([
    ["a click the router took", { defaultPrevented: true }, {}],
    ["a middle click", { button: 1 }, {}],
    ["a click that opens a tab", { metaKey: true }, {}],
    ["a click that opens a tab on Windows", { ctrlKey: true }, {}],
    ["a link to a new tab", {}, { target: "_blank" }],
    ["a download", {}, { download: true }],
  ])("is null for %s", (_, clicked, linked) => {
    expect(fullLoadTarget({ ...click, ...clicked }, link("/admin/team", linked), here)).toBeNull();
  });

  it("is null when the page doesn't change or isn't one of ours", () => {
    expect(fullLoadTarget(click, link("#more"), here)).toBeNull();
    expect(fullLoadTarget(click, link("/api/export"), here)).toBeNull();
    expect(fullLoadTarget(click, link("https://reddit.com/r/alevel"), here)).toBeNull();
  });
});
