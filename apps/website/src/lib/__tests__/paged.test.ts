import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkPage, pageNumber } from "../paged";
import { pagedHref } from "../paged-href";

const digest = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return (error as { digest?: string }).digest;
  }
};

describe("a list in pages", () => {
  it("keeps the address it always had", () => {
    expect(pagedHref("/blogs", 1)).toBe("/blogs");
    expect(pagedHref("/blogs", 2)).toBe("/blogs?page=2");
  });

  it("reads the number, sends page 1 to the list and answers 404 to nonsense", () => {
    expect(pageNumber("12", "/blogs")).toBe(12);
    expect(digest(() => pageNumber("1", "/blogs"))).toContain(";/blogs;");
    for (const value of ["0", "abc", "02", "1000", "-1"]) expect(digest(() => pageNumber(value, "/blogs"))).toContain("404");
  });

  it("sends a page past the end to the start", () => {
    expect(digest(() => checkPage(3, 2, "/blogs"))).toContain(";/blogs;");
    expect(digest(() => checkPage(2, 2, "/blogs"))).toBeUndefined();
    expect(digest(() => checkPage(1, 0, "/blogs"))).toBeUndefined();
  });

  it("answers ?page= from the built pages, and leaves page 1 and nonsense to the list", async () => {
    const { default: config } = await import(/* @vite-ignore */ path.resolve(__dirname, "../../../next.config.mjs"));
    const { beforeFiles } = (await config.rewrites()) as { beforeFiles: { source: string; has: { value: string }[] }[] };
    expect(beforeFiles.map((r) => r.source)).toEqual(["/blogs", "/author", "/author/:slug"]);
    const page = new RegExp(`^${beforeFiles[0].has[0].value}$`);
    for (const value of ["2", "9", "10", "21", "999"]) expect(page.exec(value)?.groups?.page).toBe(value);
    for (const value of ["", "0", "1", "abc", "1000", "2x"]) expect(page.test(value)).toBe(false);
  });
});
