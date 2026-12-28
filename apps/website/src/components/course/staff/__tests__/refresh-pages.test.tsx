// Phase 7.5.6b, audit A15: what staff are told about refreshing student pages.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RefreshPages from "../RefreshPages";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&rsquo;/g, "’").replace(/\s+/g, " ").trim();

describe("the refresh control on the review page", () => {
  const html = renderToStaticMarkup(<RefreshPages course="cambridge/physics/9702/2025-2027" />);

  it("says when it is needed, and that reviewed work never needs it", () => {
    const words = text(html);
    expect(words).toContain("Older notes published or removed outside these pages can take up to an hour to show");
    expect(words).toContain("Lessons and questions reviewed here show within about five minutes.");
  });

  it("is one quiet button with a place for its answer, and promises no change to any record", () => {
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain('type="button"');
    expect(text(html)).toContain("Refresh student pages now");
    expect(html).toContain('role="status"');
    expect(html).toContain("min-h-11");
    expect(text(html)).not.toMatch(/delete|remove everything|publish now/i);
  });
});
