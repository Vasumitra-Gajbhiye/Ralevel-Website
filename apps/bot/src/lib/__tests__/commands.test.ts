import assert from "node:assert/strict";
import test, { beforeEach, type TestContext } from "node:test";
import { COMMANDS, registerCommands, registerCommandsOnStart } from "../commands.js";
import { RESOURCE_FORMS } from "../resourceCommand.js";

beforeEach(() => {
  process.env.DISCORD_BOT_TOKEN = "tok";
  process.env.DISCORD_GUILD_ID = "100";
});

/** Answers each call to Discord with the next status, then 200s. */
function stubDiscord(t: TestContext, ...statuses: number[]) {
  const calls: { method: string; url: string; auth: string; body: unknown }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({
      method: String(init.method),
      url,
      auth: new Headers(init.headers).get("authorization") ?? "",
      body,
    });
    const status = statuses.shift() ?? 200;
    return Response.json(status === 200 ? (body ?? { id: "42" }) : { message: "no" }, { status });
  });
  return calls;
}

function muteConsole(t: TestContext) {
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "warn", () => {});
  return t.mock.method(console, "error", () => {});
}

test("replaces the server's commands, using the token's own application", async (t) => {
  const calls = stubDiscord(t);
  const names = await registerCommands();

  assert.deepEqual(names, COMMANDS.map((command) => command.name));
  assert.deepEqual(
    calls.map((call) => `${call.method} ${call.url}`),
    [
      "GET https://discord.com/api/v10/applications/@me",
      "PUT https://discord.com/api/v10/applications/42/guilds/100/commands",
    ],
  );
  assert.ok(calls.every((call) => call.auth === "Bot tok"));
  assert.deepEqual(calls[1].body, COMMANDS);
});

test("the resource types on offer are the ones the bot has forms for", () => {
  const addResource = COMMANDS.find((command) => command.name === "add-resource");
  const type = addResource?.options?.find((option) => option.name === "type");
  assert.ok(type && "choices" in type);
  const choices = type.choices as { value: string }[];
  assert.deepEqual(
    choices.map((choice) => choice.value).sort(),
    Object.keys(RESOURCE_FORMS).sort(),
  );
});

test("on start, tries again when Discord is down", async (t) => {
  const error = muteConsole(t);
  const calls = stubDiscord(t, 503);
  await registerCommandsOnStart([0, 0]);
  assert.deepEqual(calls.map((call) => call.method), ["GET", "GET", "PUT"]);
  assert.equal(error.mock.callCount(), 0);
});

test("on start, gives up without throwing", async (t) => {
  const error = muteConsole(t);
  const calls = stubDiscord(t, 503, 503, 503);
  await registerCommandsOnStart([0, 0]);
  assert.equal(calls.length, 3);
  assert.equal(error.mock.callCount(), 1);
});

test("on start, doesn't retry a refused token or missing settings", async (t) => {
  const error = muteConsole(t);
  const calls = stubDiscord(t, 401);
  await registerCommandsOnStart([0, 0]);
  assert.equal(calls.length, 1);

  delete process.env.DISCORD_GUILD_ID;
  await registerCommandsOnStart([0, 0]);
  assert.equal(calls.length, 1);
  assert.equal(error.mock.callCount(), 2);
});
