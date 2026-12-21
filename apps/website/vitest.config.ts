import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    // Integration suites share ralevel_test and clear the same collections.
    fileParallelism: process.env.RUN_DB_TESTS !== "1",
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
