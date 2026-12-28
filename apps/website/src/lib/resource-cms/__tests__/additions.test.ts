import { describe, expect, it } from "vitest";
import type { ResourceCMSSections } from "@/types/resources2";
import {
  buildResourceItem,
  linkKey,
  sectionsWithLink,
  withItem,
  withoutItem,
} from "@/lib/resource-cms/additions";

const page = (over: Partial<ResourceCMSSections> = {}): ResourceCMSSections => ({
  syllabus: [], notes: [], worksheets: [], tools: [], books: [], youtubeChannel: [], youtubePlaylist: [], ...over,
});

describe("buildResourceItem", () => {
  it("trims, splits tags, adds a missing https:// and drops blanks", () => {
    expect(buildResourceItem("notes", { title: " Waves ", link: "example.com/w", tags: "a, b", source: "" }))
      .toEqual({ title: "Waves", link: "https://example.com/w", tags: ["a", "b"] });
  });

  it.each([
    [{ title: "x", link: "javascript:alert(1)" }],
    [{ title: "x", link: "data:text/html,hi" }],
    [{ title: "x", link: "not a link" }],
    [{ title: "x" }],
  ])("refuses unsafe or missing links: %j", (values) => {
    expect(() => buildResourceItem("notes", values as Record<string, string>)).toThrow(/^Link must be a valid URL$/);
  });

  it("uses the CMS's own rules for boards and types", () => {
    expect(() => buildResourceItem("syllabus", { title: "x", board: "Nope", link: "https://a.test" })).toThrow(/^Board is invalid$/);
    expect(buildResourceItem("youtubePlaylist", { title: "x", playlistUrl: "https://youtu.be/1", type: "video" }).type).toBe("video");
  });
});

describe("linkKey", () => {
  it("ignores www, trailing slashes, http vs https and tracking", () => {
    expect(linkKey("http://www.Example.com/a/?utm_source=x")).toBe(linkKey("https://example.com/a"));
  });
  it("keeps what identifies the page", () => {
    expect(linkKey("https://youtube.com/watch?v=1")).not.toBe(linkKey("https://youtube.com/watch?v=2"));
    expect(linkKey("https://a.test/Doc")).not.toBe(linkKey("https://a.test/doc"));
  });
});

describe("withItem and withoutItem", () => {
  const item = { title: "New", link: "https://a.test/new" };
  it("adds once at the end, and removes only that item", () => {
    const start = page({ notes: [{ title: "Old", link: "https://a.test/old" }] });
    const once = withItem(start, "notes", item);
    expect(once.notes.map((n) => n.title)).toEqual(["Old", "New"]);
    expect(withItem(once, "notes", item)).toBe(once);
    expect(withoutItem(once, "notes", item).notes.map((n) => n.title)).toEqual(["Old"]);
  });
  it("finds the same link in other sections", () => {
    const start = page({ tools: [{ name: "Tool", url: "https://a.test/new/" }] });
    expect(sectionsWithLink(start, "notes", item)).toEqual([{ section: "tools", title: "Tool" }]);
  });
});
