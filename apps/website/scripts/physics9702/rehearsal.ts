/**
 * The local rehearsal of the Physics 9702 pilot. From the repository root:
 *
 *   pnpm pilot:seed --db ralevel_pilot --disposable [--reset]
 *   pnpm pilot:preflight --db ralevel_pilot [--url http://localhost:3217] [--expect-off]
 *   pnpm pilot:dev --db ralevel_pilot [--port 3217]
 *
 * It only ever uses the disposable test database on this computer
 * (127.0.0.1:27028), under a name starting "ralevel_pilot". No address is
 * read from the environment. See docs/plans/physics-phase-7-5-rehearsal.md.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { rehearsalEnv, applyRehearsalEnv } from "../../src/lib/physics9702/rehearsal/env";
import { parseRehearsalArgs, TargetError } from "../../src/lib/physics9702/rehearsal/target";

const WRITES = new Set(["seed"]);
const USAGE = "Usage: pnpm pilot:seed | pilot:preflight | pilot:dev  --db ralevel_pilot  (see the top of scripts/physics9702/rehearsal.ts)";

async function main() {
  const args = parseRehearsalArgs(process.argv.slice(2), { writes: (command) => WRITES.has(command) });
  const { command, target } = args;

  if (command === "seed") {
    applyRehearsalEnv(target);
    const { seedRehearsal } = await import("../../src/lib/physics9702/rehearsal/seed");
    const report = await seedRehearsal(target, { reset: args.reset });
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  if (command === "preflight") {
    applyRehearsalEnv(target);
    const { runPreflight, printPreflight } = await import("../../src/lib/physics9702/rehearsal/preflight");
    const results = await runPreflight(target, { url: args.url, expectOff: args.expectOff });
    if (!printPreflight(results)) process.exitCode = 1;
    return;
  }

  if (command === "dev") {
    applyRehearsalEnv(target);
    const { runPreflight, printPreflight } = await import("../../src/lib/physics9702/rehearsal/preflight");
    if (!printPreflight(await runPreflight(target, { url: null, expectOff: false }))) {
      console.error("\nNot starting: fix the failed checks above first.");
      process.exitCode = 1;
      return;
    }
    const { default: mongoose } = await import("mongoose");
    await mongoose.disconnect();
    // Pages remember what they read for a day. A copy remembered from another database must never be shown here.
    fs.rmSync(path.resolve(__dirname, "../../.next/dev/cache"), { recursive: true, force: true });
    console.log(`\nStarting the rehearsal on http://localhost:${args.port} with ${target.db}. Only this computer can open it.\n`);
    // Loopback only: -H localhost never listens on the network.
    const child = spawn("pnpm", ["exec", "next", "dev", "--webpack", "-H", "localhost", "-p", String(args.port)], {
      cwd: path.resolve(__dirname, "../.."),
      stdio: "inherit",
      env: { ...process.env, ...rehearsalEnv(target), NODE_ENV: "development" },
    });
    child.on("exit", (code) => process.exit(code ?? 0));
    return;
  }

  throw new TargetError(USAGE);
}

main()
  .then(async () => {
    if (process.argv[2] === "dev" && !process.exitCode) return;
    const { default: mongoose } = await import("mongoose");
    await mongoose.disconnect();
  })
  .catch((error: unknown) => {
    console.error(error instanceof TargetError ? error.message : error);
    process.exit(1);
  });
