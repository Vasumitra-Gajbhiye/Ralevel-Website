import { describe, expect, it } from "vitest";
import { accountsClosed, isSignInPath, pageAccountsClosed, type SessionEnv } from "../session";

const guestOnly: SessionEnv = { NODE_ENV: "development", PHYSICS_9702_PILOT: "local", MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_pilot", PILOT_ACCOUNTS: "off" };

describe("a guest-only rehearsal", () => {
  it("closes sign-in only for a local pilot on a rehearsal database that asked for it", () => {
    expect(accountsClosed(guestOnly)).toBe(true);
    expect(accountsClosed({ ...guestOnly, MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_pilot_wave1" })).toBe(true);
  });

  it.each<[string, Partial<SessionEnv>]>([
    ["the live site", { NODE_ENV: "production" }],
    ["a hosted build", { VERCEL: "1" }],
    ["a test run", { NODE_ENV: "test" }],
    ["the pilot off", { PHYSICS_9702_PILOT: undefined }],
    ["the pilot misspelt", { PHYSICS_9702_PILOT: "on" }],
    ["the development database", { MONGODB_URI: "mongodb://127.0.0.1:27027/ralevel_dev" }],
    ["the test database", { MONGODB_URI: "mongodb://127.0.0.1:27028/ralevel_test" }],
    ["a remote database", { MONGODB_URI: "mongodb+srv://db.example.com/ralevel_pilot" }],
    ["no database", { MONGODB_URI: undefined }],
    ["accounts left on", { PILOT_ACCOUNTS: "on" }],
    ["no setting", { PILOT_ACCOUNTS: undefined }],
  ])("never closes sign-in for %s", (_name, change) => {
    expect(accountsClosed({ ...guestOnly, ...change })).toBe(false);
  });

  it("names only the sign-in and sign-up pages", () => {
    for (const path of ["/sign-in", "/sign-in/", "/sign-in/factor-one", "/sign-up", "/sign-up/verify"]) expect(isSignInPath(path), path).toBe(true);
    for (const path of ["/", "/sign-in-help", "/practice", "/api/sign-in", "/auth/switch", "/admin", "/signin"]) expect(isSignInPath(path), path).toBe(false);
  });

  it("changes the page's wording only for exactly off", () => {
    expect(pageAccountsClosed("off")).toBe(true);
    for (const value of [undefined, "", "on", "OFF"]) expect(pageAccountsClosed(value)).toBe(false);
  });
});
