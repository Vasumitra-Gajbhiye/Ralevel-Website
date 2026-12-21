import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { resolveLesson, sectionAnchors } from "@/lib/course/adapter";
import { entry, LEGACY_2_1_MARKDOWN } from "@/lib/course/__tests__/fixtures";
import MarkdownRenderer from "../MarkdownRenderer";

const render = (content: string, anchors?: Record<string, string>) =>
  renderToStaticMarkup(createElement(MarkdownRenderer, { content, anchors }));
const count = (html: string, text: string) => html.split(text).length - 1;

describe("MarkdownRenderer section anchors", () => {
  const anchors = sectionAnchors(resolveLesson(entry, "2.1", { detailedNotesMarkdown: LEGACY_2_1_MARKDOWN })!);

  it("puts each section id on exactly one heading", () => {
    const html = render(LEGACY_2_1_MARKDOWN, anchors);
    for (const id of ["quantities", "motion-graphs", "equations", "free-fall", "projectiles"]) {
      expect(count(html, `id="${id}"`), id).toBe(1);
    }
    expect(html).toMatch(/<h3 id="motion-graphs"[^>]*>Graphical Representation/);
    expect(html).toMatch(/<h3 id="free-fall"[^>]*>Free Fall/);
  });

  it("adds no ids without anchors, and ignores headings it has no anchor for", () => {
    expect(render(LEGACY_2_1_MARKDOWN)).not.toContain(" id=");
    const html = render("### Other\n\n### Free Fall", { "free fall": "free-fall" });
    expect(count(html, " id=")).toBe(1);
    expect(html).toMatch(/<h3 class="[^"]*">Other/);
  });

  it("anchors a heading that contains maths", () => {
    const html = render("### Experimental Determination of $g$", { "experimental determination of g": "free-fall" });
    expect(html).toContain('id="free-fall"');
  });
});

describe("MarkdownRenderer images", () => {
  it("renders nothing for an unfilled image slot", () => {
    const html = render("Before\n\n![Diagram](PENDING_IMAGE_URL)\n\nAfter");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("PENDING_IMAGE_URL");
    expect(html).toContain("Before");
    expect(html).toContain("After");
  });

  it("still renders a real image", () => {
    const html = render("![Graph](https://example.com/g.png)");
    expect(html).toContain('src="https://example.com/g.png"');
    expect(html).toContain('alt="Graph"');
  });
});
