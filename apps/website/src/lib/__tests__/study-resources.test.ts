import { expect, it } from "vitest";
import { groupResources } from "../study-resources";

it("orders paper years, drops broken links and keeps all live material separate from drafts", () => {
  const resource = {
    notes: [{ title: "Reading", link: "https://example.org/read" }],
    draft: {
      notes: [{ title: "Not approved", link: "https://example.org/draft" }],
    },
    pastPapers: [
      { board: "AQA", year: 2021, link: "/papers/21" },
      { board: "CAIE", year: "2024", link: "/papers/24" },
    ],
    tools: [{ name: "Broken", url: "javascript:void(0)" }],
    worksheets: [{ title: "Exam questions", topic: "Forces", link: "/forces" }],
  };
  const groups = groupResources(resource);
  expect(groups.map((g) => g.id)).toEqual(["notes", "papers", "worksheets"]);
  expect(groups[0].items.map((i) => i.title)).toEqual(["Reading"]);
  expect(groups[1].items.map((i) => i.year)).toEqual(["2024", "2021"]);
  expect(groups[2].items[0].detail).toBe("Forces");
});

it("keeps History deep links usable without inventing available years", () => {
  const pastPapers = [2024, 2025].map((year) => ({
    board: "CAIE",
    year,
    link: "",
  }));
  const [group] = groupResources({ pastPapers }, "history");
  expect(group.id).toBe("papers");
  expect(group.items).toHaveLength(1);
  expect(group.items[0].year).toBe("");
  expect(group.items[0].href).toContain("history-9489/past-papers/");
  pastPapers[0].link = "/history/2024";
  expect(
    groupResources({ pastPapers }, "history")[0].items.map((i) => i.href),
  ).toEqual(["/history/2024"]);
});
