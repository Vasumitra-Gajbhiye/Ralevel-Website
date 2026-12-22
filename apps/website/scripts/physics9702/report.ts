/**
 * The beta's figures from session records. From the repository root:
 *
 *   pnpm pilot:report <record.json> [<record.json> …] --participants CODE,CODE [--through YYYY-MM-DD] [--stream qa|all] [--json]
 *
 * `--participants` is the profile codes written on the session sheets of real
 * participants. Without it the report counts every coded browser, staff's
 * included, and says that nothing in it is a finding. `--through` is the last
 * day counted: later events are left out and said to be.
 *
 * Each file is a "session record" downloaded from /practice/rehearsal-check in
 * one participant's browser. This reads those files and prints. It opens no
 * database and sends nothing anywhere. See
 * docs/plans/physics-phase-7-5-rehearsal.md.
 */
import fs from "node:fs";
import { inWords, readRecords, report } from "../../src/lib/course/metrics";

const USAGE = "Usage: pnpm pilot:report <record.json> [<record.json> …] --participants CODE,CODE [--through YYYY-MM-DD] [--stream qa|all] [--json]";
const CODE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

/** A real calendar day, so 2026-02-30 and 2026-13-01 are refused rather than quietly compared as text. */
const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && new Date(`${text}T00:00:00Z`).toISOString().slice(0, 10) === text;

function main() {
  const args = process.argv.slice(2);
  const files: string[] = [];
  let through: string | undefined;
  let stream: "cohort" | "qa" | "all" = "cohort";
  let json = false;
  let participants: string[] | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--json") json = true;
    else if (arg === "--through") through = args[++i];
    else if (arg === "--participants") participants = (args[++i] ?? "").split(",").map((c) => c.trim()).filter(Boolean);
    else if (arg === "--stream") stream = args[++i] as typeof stream;
    else if (arg.startsWith("--")) throw new Error(`Unknown option ${arg}. ${USAGE}`);
    else files.push(arg);
  }
  if (!files.length) throw new Error(USAGE);
  if (through !== undefined && !isDay(through)) throw new Error("--through needs a real day written as YYYY-MM-DD, such as 2026-12-23. It is the last day counted, in the days the participants' own browsers recorded.");
  if (participants && (!participants.length || participants.some((c) => !CODE.test(c)))) throw new Error("--participants needs profile codes such as ABCD-2345, with commas between them.");
  if (participants && stream !== "cohort") throw new Error("--participants counts real sessions, so it does not go with --stream.");
  // A code and an unmoved clock do not make a browser a participant's. Only the session sheets do.
  if (!participants && stream === "cohort") {
    throw new Error(
      "Say whose records to count. For a finding: --participants with the profile codes from the consented session sheets. To check the instruments only: --stream all (or qa), which is never a finding.",
    );
  }
  if (!["cohort", "qa", "all"].includes(stream)) throw new Error("--stream is qa or all. Left out, only real sessions are counted.");

  // pnpm runs this inside apps/website, so a path is read from where the command was typed.
  const from = process.env.INIT_CWD ?? process.cwd();
  const texts = files.map((file) => fs.readFileSync(fs.existsSync(file) ? file : `${from}/${file}`, "utf8"));
  const { events, unreadable, rejected } = readRecords(texts);
  const result = report(events, { stream, observedThrough: through, participants });
  if (json) {
    console.log(JSON.stringify({ files: files.length, unreadable, rejected, stream, through: through ?? null, participants: participants ?? null, report: result }, null, 2));
    return;
  }
  console.log(`${files.length} ${files.length === 1 ? "file" : "files"}, ${events.length} events read.`);
  if (unreadable) console.log(`${unreadable} ${unreadable === 1 ? "file was" : "files were"} not a session record and left out.`);
  if (rejected) console.log(`${rejected} ${rejected === 1 ? "entry was" : "entries were"} not an event and left out.`);
  console.log(
    stream === "cohort"
      ? `Counting the ${participants!.length} listed ${participants!.length === 1 ? "participant" : "participants"} only. Sessions with the test clock on are left out.`
      : stream === "qa"
        ? "Counting test sessions only: the test clock was on. These are not findings about students."
        : "Counting everything, test sessions included. This is for checking the instruments, never for a finding.",
  );
  console.log("");
  for (const line of inWords(result)) console.log(line);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
