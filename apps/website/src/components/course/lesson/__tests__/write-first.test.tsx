// Phase 7.5.3, audit A09: a task to do on paper before the worked steps are
// shown. It must ask, hide the steps, and offer nothing to type or submit: it
// is never marked, sent or saved, so it can never count towards anything.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { lessonRevisions } from "@/lib/course/lessons";
import type { LessonBlock } from "@/lib/course/lessons/types";
import { FullSection } from "../LessonBlocks";

const lesson = lessonRevisions("cambridge/physics/9702/2025-2027")[0];
const blockOf = (section: string, id: string) => lesson.sections.find((s) => s.id === section)!.blocks.find((b) => b.id === id) as LessonBlock;
const render = (block: LessonBlock) => renderToStaticMarkup(createElement(FullSection, { id: "s", blocks: [block], glossary: { href: "/glossary", terms: {} } }));
const text = (html: string) => html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("a task to write first", () => {
  const tasks = [
    ["motion-graphs", "sketch-a-motion"],
    ["equations", "deriving-the-equations"],
    ["free-fall", "finding-g"],
  ] as const;

  it("asks before it shows: the prompt is open and the steps are folded away", () => {
    for (const [section, id] of tasks) {
      const html = render(blockOf(section, id));
      const [before, folded] = html.split("<details");
      expect(text(before), id).toContain("Try it on paper first");
      expect(text(before), id).toContain("This isn’t marked, and nothing you write is saved.");
      expect(folded, id).toBeDefined();
      expect(html.match(/<details/g), id).toHaveLength(1);
      expect(html, id).not.toMatch(/<details[^>]*\sopen/);
      expect(text(folded), id).toContain("Show the steps and check yours");
      expect(text(folded), id).toContain("Check yours");
      // No worked step is readable until the student asks for it.
      const block = blockOf(section, id) as Extract<LessonBlock, { kind: "steps" }>;
      for (const step of block.steps) {
        expect(text(before), `${id}: ${step.title}`).not.toContain(step.title);
        expect(text(folded), `${id}: ${step.title}`).toContain(step.title);
      }
    }
  });

  it("has nothing to type, tick or send", () => {
    for (const [section, id] of tasks) {
      const html = render(blockOf(section, id));
      expect(html, id).not.toMatch(/<(input|textarea|form|button|select)\b/);
      expect(html, id).not.toMatch(/contenteditable/i);
    }
  });

  it("keeps the 44px target on the one control it has", () => {
    expect(render(blockOf("equations", "deriving-the-equations"))).toMatch(/<summary class="[^"]*min-h-11/);
  });

  it("leaves a steps block without a task exactly as it was", () => {
    const plain: LessonBlock = { kind: "steps", title: "Method", steps: [{ title: "Measure", md: "Use a rule." }] };
    const html = render(plain);
    expect(text(html)).toContain("Measure");
    expect(html).not.toContain("<details");
    expect(text(html)).not.toContain("Try it on paper first");
  });
});
