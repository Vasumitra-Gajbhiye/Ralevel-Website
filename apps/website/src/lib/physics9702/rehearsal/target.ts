// Where the rehearsal commands may write. Never an address from the
// environment: the database is always the disposable test service on this
// computer, and its name has to be typed and has to say what it is for.
// Pure, so the rule can be tested without a database.

/** The in-memory test service from docker-compose.dev.yml. Wiped whenever it restarts. */
export const REHEARSAL_HOST = "127.0.0.1";
export const REHEARSAL_PORT = 27028;
export const DEFAULT_REHEARSAL_DB = "ralevel_pilot";

/** "ralevel_pilot" or "ralevel_pilot_<label>". Never the development, test or production names. */
const NAME = /^ralevel_pilot(_[a-z0-9]{1,24})?$/;

export type RehearsalTarget = { db: string; uri: string };

export class TargetError extends Error {}

export function rehearsalUri(db: string): string {
  if (!NAME.test(db)) {
    throw new TargetError(
      `Refusing database "${db}". A rehearsal database is named ${DEFAULT_REHEARSAL_DB} or ${DEFAULT_REHEARSAL_DB}_<label> (lower-case letters and digits).`,
    );
  }
  return `mongodb://${REHEARSAL_HOST}:${REHEARSAL_PORT}/${db}`;
}

/**
 * Checks an address someone else built, such as the one a running site reports.
 * Only the exact form `rehearsalUri` makes is accepted.
 */
export function isRehearsalUri(uri: string | undefined): boolean {
  const match = /^mongodb:\/\/127\.0\.0\.1:27028\/([a-z0-9_]+)$/.exec(uri ?? "");
  return !!match && NAME.test(match[1]);
}

export type RehearsalArgs = {
  command: string;
  target: RehearsalTarget;
  /** Empties the rehearsal database first. */
  reset: boolean;
  /** A running local site to compare with, for `preflight`. */
  url: string | null;
  /** `preflight` then expects the ordinary site, with the pilot switched off. */
  expectOff: boolean;
  port: number;
  /** `dev`: let "Report an issue" store reports, with a receipt kept in the sender's browser. */
  reports: boolean;
  /** `dev`: let people sign in. Without it the sign-in pages are closed. */
  accounts: boolean;
  /** `preflight`: also run the gate a student session must pass. It fails unless everything is in place. */
  students: boolean;
  /** `preflight`: a version list written earlier by `manifest`, to compare with what is served now. */
  manifest: string | null;
  /** `reports`: which reports to delete, by reference or ID, or all of them. Null only lists them. */
  remove: string[] | "all" | null;
};

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** A site address on this computer, without a trailing slash. */
export function localSiteUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new TargetError(`"${value}" isn't an address. Use one like http://localhost:3217.`);
  }
  if (url.protocol !== "http:" || !LOOPBACK.has(url.hostname)) {
    throw new TargetError(`Refusing ${value}. A rehearsal is only ever checked on this computer, at http://localhost:<port>.`);
  }
  return url.origin;
}

/**
 * Reads the command line. `--db` and `--disposable` are both required for
 * anything that writes, so nothing is ever written by default.
 */
export function parseRehearsalArgs(argv: readonly string[], { writes }: { writes: (command: string) => boolean }): RehearsalArgs {
  const [command = "", ...rest] = argv;
  const flags = new Set<string>();
  const values = new Map<string, string>();
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith("--")) throw new TargetError(`Unexpected "${arg}".`);
    const [name, inline] = arg.slice(2).split("=", 2);
    if (["db", "url", "port", "manifest", "remove"].includes(name)) {
      const value = inline ?? rest[++i];
      if (!value || value.startsWith("--")) throw new TargetError(`--${name} needs a value.`);
      values.set(name, value);
    } else if (["disposable", "reset", "expect-off", "reports", "accounts", "students", "remove-all"].includes(name) && inline === undefined) {
      flags.add(name);
    } else {
      throw new TargetError(`Unknown option --${name}.`);
    }
  }
  const db = values.get("db");
  if (!db) throw new TargetError(`Name the rehearsal database: --db ${DEFAULT_REHEARSAL_DB}`);
  const uri = rehearsalUri(db);
  const removes = values.has("remove") || flags.has("remove-all");
  if (removes && command !== "reports") throw new TargetError("--remove and --remove-all only go with pilot:reports.");
  if (values.has("remove") && flags.has("remove-all")) throw new TargetError("Use --remove or --remove-all, not both.");
  if ((writes(command) || removes) && !flags.has("disposable")) {
    throw new TargetError(`"${command}" writes to ${db}. Add --disposable to confirm that everything in it can be thrown away.`);
  }
  if (flags.has("reset") && !writes(command)) throw new TargetError(`--reset only goes with a command that writes.`);
  for (const flag of ["reports", "accounts"]) {
    if (flags.has(flag) && command !== "dev") throw new TargetError(`--${flag} only goes with pilot:dev, which starts the site.`);
  }
  if ((flags.has("students") || values.has("manifest")) && command !== "preflight") throw new TargetError("--students and --manifest only go with pilot:preflight.");
  if (flags.has("students") && flags.has("expect-off")) throw new TargetError("--students checks the pilot, and --expect-off checks that it is off. Run them apart.");
  const port = Number(values.get("port") ?? 3217);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new TargetError("--port must be a number from 1024 to 65535.");
  const url = values.get("url");
  return {
    command,
    target: { db, uri },
    reset: flags.has("reset"),
    url: url ? localSiteUrl(url) : null,
    expectOff: flags.has("expect-off"),
    port,
    reports: flags.has("reports"),
    accounts: flags.has("accounts"),
    students: flags.has("students"),
    manifest: values.get("manifest") ?? null,
    remove: flags.has("remove-all") ? "all" : values.has("remove") ? values.get("remove")!.split(",").map((w) => w.trim()).filter(Boolean) : null,
  };
}
