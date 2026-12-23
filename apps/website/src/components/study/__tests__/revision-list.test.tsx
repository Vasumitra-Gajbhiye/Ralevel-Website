import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import RevisionList from "../RevisionList";

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

it("lists each topic once under its chapter, leading to its revision notes", () => {
  const href = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion?view=quick";
  const html = renderToStaticMarkup(
    createElement(RevisionList, {
      courses: [
        {
          id: "cambridge/physics/9702",
          title: "Physics 9702",
          detail: "Cambridge · AS Level · Exams in 2025–2027",
          chapters: [{ id: "2", title: "Kinematics", topics: [{ id: "2.1", title: "Equations of motion", href, sections: ["Describing motion", "Motion graphs"] }] }],
        },
      ],
    }),
  );
  expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([href]);
  expect(text(html)).toMatch(/Physics 9702 .*2 Kinematics 2\.1 Equations of motion Describing motion · Motion graphs/);
});

it("says so when there are none", () => {
  const html = renderToStaticMarkup(createElement(RevisionList, { courses: [] }));
  expect(text(html)).toContain("No revision notes yet.");
  expect(html).not.toContain("<a");
});
