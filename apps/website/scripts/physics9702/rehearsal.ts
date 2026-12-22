/**
 * The local rehearsal of the Physics 9702 pilot. From the repository root:
 *
 *   pnpm pilot:seed --db ralevel_pilot --disposable [--reset]
 *   pnpm pilot:preflight --db ralevel_pilot [--url http://localhost:3217] [--expect-off] [--students] [--manifest <file>]
 *   pnpm pilot:manifest --db ralevel_pilot
 *   pnpm pilot:dev --db ralevel_pilot [--port 3217] [--reports] [--accounts]
 *   pnpm pilot:reports --db ralevel_pilot [--remove <reference,…> | --remove-all] [--disposable]
 *
 * `pilot:preflight` alone is the internal QA check: it passes on unreviewed
 * drafts and says so. `--students` adds the gate a student session must pass,
 * which fails unless every part of it is in place, and can never be passed by
 * this command alone: the human evidence is always listed as pending.
 *
 * `pilot:dev` stores no "Report an issue" reports and closes sign-in unless
 * `--reports` or `--accounts` asks for them.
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
const USAGE = "Usage: pnpm pilot:seed | pilot:preflight | pilot:manifest | pilot:dev | pilot:reports  --db ralevel_pilot  (see the top of scripts/physics9702/rehearsal.ts)";

/** pnpm runs this inside apps/website, so a path is read from where the command was typed. */
function readFile(file: string): string {
  const from = process.env.INIT_CWD ?? process.cwd();
  return fs.readFileSync(path.isAbsolute(file) || fs.existsSync(file) ? file : path.join(from, file), "utf8");
}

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
    const results = await runPreflight(target, { url: args.url, expectOff: args.expectOff, manifest: args.manifest ? readFile(args.manifest) : null });
    if (!printPreflight(results)) process.exitCode = 1;
    if (args.students) {
      const { runStudentGate, printStudentGate } = await import("../../src/lib/physics9702/rehearsal/student-gate");
      // Never 0: 1 when something the site can see is not in place, 2 when only people's evidence is left.
      process.exitCode = printStudentGate(await runStudentGate(target, results));
    }
    return;
  }

  if (command === "manifest") {
    applyRehearsalEnv(target);
    const { buildManifest } = await import("../../src/lib/physics9702/rehearsal/manifest");
    console.log(JSON.stringify(await buildManifest(target), null, 2));
    return;
  }

  if (command === "reports") {
    applyRehearsalEnv(target);
    const { listReports, printReports, removeReports } = await import("../../src/lib/physics9702/rehearsal/reports");
    if (!args.remove) return printReports(await listReports(target));
    const done = await removeReports(target, args.remove === "all" ? { all: true } : { wanted: args.remove });
    if (done.unknown.length || done.ambiguous.length) {
      if (done.unknown.length) console.error(`No report here matches: ${done.unknown.join(", ")}.`);
      if (done.ambiguous.length) console.error(`More than one report matches: ${done.ambiguous.join(", ")}. Give the full ID.`);
      console.error("Nothing was removed. List them with pnpm pilot:reports --db <name>.");
      process.exitCode = 1;
      return;
    }
    if (done.absent.length) console.log(`Not in the database, and marked so that a late copy is refused: ${done.absent.join(", ")}.`);
    console.log(`Removed ${done.removed} of ${done.asked} asked for. ${done.left} ${done.left === 1 ? "report is" : "reports are"} left in ${target.db}, read back after the delete.`);
    if (done.removed !== done.asked) process.exitCode = 1;
    return;
  }

  if (command === "dev") {
    const options = { reports: args.reports, accounts: args.accounts };
    applyRehearsalEnv(target, options);
    const { runPreflight, printPreflight } = await import("../../src/lib/physics9702/rehearsal/preflight");
    if (!printPreflight(await runPreflight(target, { url: null, expectOff: false, manifest: null }))) {
      console.error("\nNot starting: fix the failed checks above first.");
      process.exitCode = 1;
      return;
    }
    const { default: mongoose } = await import("mongoose");
    await mongoose.disconnect();
    // Pages remember what they read for a day. A copy remembered from another database must never be shown here.
    fs.rmSync(path.resolve(__dirname, "../../.next/dev/cache"), { recursive: true, force: true });
    console.log(`\nStarting the rehearsal on http://localhost:${args.port} with ${target.db}. Only this computer can open it.`);
    console.log(
      args.reports
        ? "“Report an issue” is ON: each report is stored in this database, and the sender’s browser keeps a receipt to withdraw it by."
        : "“Report an issue” is off: nothing a participant types is stored. Start with --reports to turn it on.",
    );
    console.log(args.accounts ? "Sign-in is ON. Use the team’s own test accounts only.\n" : "Sign-in is closed: everyone is a guest. Start with --accounts to open it.\n");
    // Loopback only: -H localhost never listens on the network.
    const child = spawn("pnpm", ["exec", "next", "dev", "--webpack", "-H", "localhost", "-p", String(args.port)], {
      cwd: path.resolve(__dirname, "../.."),
      stdio: "inherit",
      env: { ...process.env, ...rehearsalEnv(target, options), NODE_ENV: "development" },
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
