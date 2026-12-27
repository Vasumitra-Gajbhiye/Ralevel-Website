import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import config from "../../../../tailwind.config";

const root = path.resolve(__dirname, "../../../..");

describe("Tailwind content", () => {
  // A class in a file Tailwind doesn't read is silently left out of the build.
  it("reads every folder under src that writes class names", () => {
    const scanned = (config.content as string[]).map((glob) => glob.replace(/^\.\//, "").split("/**")[0]);
    const missed = readdirSync(path.join(root, "src"), { recursive: true, encoding: "utf8" })
      .map((file) => path.posix.join("src", file.split(path.sep).join("/")))
      .filter((file) => /\.tsx$/.test(file) && !file.includes("__tests__"))
      .filter((file) => !scanned.some((folder) => file.startsWith(folder + "/")))
      .filter((file) => /className=/.test(readFileSync(path.join(root, file), "utf8")));
    expect(missed).toEqual([]);
  });
});
