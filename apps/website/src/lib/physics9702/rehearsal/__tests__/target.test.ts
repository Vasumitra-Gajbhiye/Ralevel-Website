import { describe, expect, it } from "vitest";
import { isRehearsalUri, localSiteUrl, parseRehearsalArgs, rehearsalUri, TargetError } from "../target";

const writes = (command: string) => command === "seed";
const parse = (...argv: string[]) => parseRehearsalArgs(argv, { writes });

describe("the rehearsal database", () => {
  it("is always the disposable test service on this computer", () => {
    expect(rehearsalUri("ralevel_pilot")).toBe("mongodb://127.0.0.1:27028/ralevel_pilot");
    expect(rehearsalUri("ralevel_pilot_wave1")).toBe("mongodb://127.0.0.1:27028/ralevel_pilot_wave1");
  });

  it("can never be the development, test or production database", () => {
    for (const name of ["ralevel_dev", "ralevel_test", "r_alevel", "ralevel_seed", "admin", "", "ralevel_pilot_", "ralevel_pilot-1", "RALEVEL_PILOT", "ralevel_pilot/../r_alevel", "ralevel_pilot?x=1", "ralevel_pilotx"]) {
      expect(() => rehearsalUri(name), name).toThrow(TargetError);
    }
  });

  it("recognises only the exact address it would build", () => {
    expect(isRehearsalUri("mongodb://127.0.0.1:27028/ralevel_pilot")).toBe(true);
    for (const uri of [
      undefined,
      "",
      "mongodb://127.0.0.1:27027/ralevel_pilot",
      "mongodb://127.0.0.1:27028/ralevel_test",
      "mongodb://localhost:27028/ralevel_pilot",
      "mongodb://db.example.com:27028/ralevel_pilot",
      "mongodb+srv://127.0.0.1:27028/ralevel_pilot",
      "mongodb://127.0.0.1:27028,db.example.com/ralevel_pilot",
      "mongodb://user:pass@127.0.0.1:27028/ralevel_pilot",
      "mongodb://127.0.0.1:27028/ralevel_pilot?replicaSet=x",
    ]) {
      expect(isRehearsalUri(uri), String(uri)).toBe(false);
    }
  });
});

describe("the command line", () => {
  it("writes nothing without a named database and --disposable", () => {
    expect(() => parse("seed")).toThrow(/Name the rehearsal database/);
    expect(() => parse("seed", "--db", "ralevel_pilot")).toThrow(/--disposable/);
    expect(() => parse("seed", "--db", "ralevel_dev", "--disposable")).toThrow(/Refusing database/);
    expect(parse("seed", "--db", "ralevel_pilot", "--disposable")).toMatchObject({
      command: "seed",
      target: { db: "ralevel_pilot", uri: "mongodb://127.0.0.1:27028/ralevel_pilot" },
      reset: false,
    });
  });

  it("reads without --disposable, but still only from a rehearsal database", () => {
    expect(parse("preflight", "--db=ralevel_pilot").target.db).toBe("ralevel_pilot");
    expect(() => parse("preflight", "--db", "ralevel_test")).toThrow(/Refusing database/);
  });

  it("empties the database only when asked, and only for a command that writes", () => {
    expect(parse("seed", "--db", "ralevel_pilot", "--disposable", "--reset").reset).toBe(true);
    expect(() => parse("preflight", "--db", "ralevel_pilot", "--reset")).toThrow(/--reset only/);
  });

  it("takes no address for the database from anywhere", () => {
    expect(() => parse("seed", "--uri", "mongodb://db.example.com/r_alevel", "--disposable")).toThrow(/Unknown option --uri/);
    expect(() => parse("seed", "mongodb://db.example.com/r_alevel")).toThrow(/Unexpected/);
  });

  it("checks a running site only on this computer", () => {
    expect(parse("preflight", "--db", "ralevel_pilot", "--url", "http://localhost:3217/").url).toBe("http://localhost:3217");
    expect(localSiteUrl("http://127.0.0.1:3000")).toBe("http://127.0.0.1:3000");
    for (const url of ["https://ralevel.com", "http://192.168.1.20:3217", "http://0.0.0.0:3217", "http://localhost.example.com:3217", "localhost:3217", "ftp://localhost"]) {
      expect(() => localSiteUrl(url), url).toThrow(TargetError);
    }
  });

  it("refuses a port outside the ordinary range and options it doesn't know", () => {
    expect(() => parse("dev", "--db", "ralevel_pilot", "--port", "80")).toThrow(/--port/);
    expect(() => parse("dev", "--db", "ralevel_pilot", "--host", "0.0.0.0")).toThrow(/Unknown option --host/);
    expect(parse("dev", "--db", "ralevel_pilot", "--port", "3300").port).toBe(3300);
  });

  it("lists reports without writing, and deletes only when told the database is disposable", () => {
    expect(parse("reports", "--db", "ralevel_pilot")).toMatchObject({ command: "reports", remove: null });
    expect(() => parse("reports", "--db", "ralevel_pilot", "--remove", "1a2b3c4d")).toThrow(/Add --disposable/);
    expect(() => parse("reports", "--db", "ralevel_pilot", "--remove-all")).toThrow(/Add --disposable/);
    expect(parse("reports", "--db", "ralevel_pilot", "--disposable", "--remove", "1a2b3c4d, 5e6f7a8b").remove).toEqual(["1a2b3c4d", "5e6f7a8b"]);
    expect(parse("reports", "--db", "ralevel_pilot", "--disposable", "--remove-all").remove).toBe("all");
    expect(() => parse("reports", "--db", "ralevel_pilot", "--disposable", "--remove-all", "--remove", "x")).toThrow(/not both/);
    expect(() => parse("seed", "--db", "ralevel_pilot", "--disposable", "--remove-all")).toThrow(/only go with pilot:reports/);
    expect(() => parse("reports", "--db", "ralevel_dev", "--disposable", "--remove-all")).toThrow();
  });

  it("turns reports and sign-in on only when starting the site, and only when asked", () => {
    expect(parse("dev", "--db", "ralevel_pilot")).toMatchObject({ reports: false, accounts: false });
    expect(parse("dev", "--db", "ralevel_pilot", "--reports", "--accounts")).toMatchObject({ reports: true, accounts: true });
    expect(() => parse("preflight", "--db", "ralevel_pilot", "--reports")).toThrow(/--reports only goes with pilot:dev/);
    expect(() => parse("seed", "--db", "ralevel_pilot", "--disposable", "--accounts")).toThrow(/--accounts only goes with pilot:dev/);
    expect(() => parse("dev", "--db", "ralevel_pilot", "--reports=yes")).toThrow(/Unknown option --reports/);
  });

  it("keeps the student gate and the version list to the check that reads", () => {
    expect(parse("preflight", "--db", "ralevel_pilot", "--students", "--manifest", "list.json")).toMatchObject({ students: true, manifest: "list.json" });
    expect(parse("preflight", "--db", "ralevel_pilot")).toMatchObject({ students: false, manifest: null });
    expect(() => parse("dev", "--db", "ralevel_pilot", "--students")).toThrow(/only go with pilot:preflight/);
    expect(() => parse("seed", "--db", "ralevel_pilot", "--disposable", "--manifest", "x")).toThrow(/only go with pilot:preflight/);
    expect(() => parse("preflight", "--db", "ralevel_pilot", "--students", "--expect-off")).toThrow(/Run them apart/);
    expect(() => parse("preflight", "--db", "ralevel_pilot", "--manifest")).toThrow(/--manifest needs a value/);
  });
});
