import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import test, { beforeEach, type TestContext } from "node:test";
import { handleDiscordInteraction } from "../interactions.js";
import { RESOURCE_FORMS } from "../resourceCommand.js";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const MOD = "501";

beforeEach(() => {
  Object.assign(process.env, {
    DISCORD_PUBLIC_KEY: publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex"),
    DISCORD_GUILD_ID: "100",
    DISCORD_JR_ADMIN_ROLE_ID: "301",
    DISCORD_SR_ADMIN_ROLE_ID: "302",
    DISCORD_RESOURCE_ROLE_IDS: `${MOD}, 502`,
    INTERNAL_BOT_SECRET: "bot-secret",
    NEXT_PUBLIC_URL: "https://site.test",
  });
  delete process.env.WEBSITE_INTERNAL_URL;
  // The command must work without any of the ban-appeal settings.
  delete process.env.DISCORD_BAN_APPEAL_CHANNEL_ID;
});

type Reply = { type: number; data: Record<string, any> };

async function send(interaction: Record<string, unknown>, roles = [MOD], guild = "100") {
  const body = JSON.stringify({
    application_id: "app",
    token: "tok",
    guild_id: guild,
    member: { user: { id: "777777", username: "mo" }, roles },
    ...interaction,
  });
  const timestamp = "1700000000";
  const response = await handleDiscordInteraction(
    new Request("http://bot/interactions", {
      method: "POST",
      body,
      headers: {
        "X-Signature-Ed25519": sign(null, Buffer.from(timestamp + body), privateKey).toString("hex"),
        "X-Signature-Timestamp": timestamp,
      },
    }),
  );
  assert.equal(response.status, 200);
  return (await response.json()) as Reply;
}

const SUBJECTS = [
  { slug: "further-maths", subject: "Further Mathematics" },
  { slug: "mathematics", subject: "Mathematics" },
  { slug: "physics", subject: "Physics" },
];

/** Stands in for the website and Discord; `edited` resolves with the final message. */
function mockFetch(t: TestContext, website: (path: string, body: any) => Response) {
  const calls: { path: string; body: any; secret: string | null }[] = [];
  let resolveEdit: (message: any) => void;
  const edited = new Promise<any>((resolve) => (resolveEdit = resolve));
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (url.host === "discord.com") {
      assert.equal(url.pathname, "/api/v10/webhooks/app/tok/messages/@original");
      resolveEdit(body);
      return new Response("{}");
    }
    assert.equal(url.origin, "https://site.test");
    calls.push({ path: url.pathname, body, secret: new Headers(init?.headers).get("x-internal-bot-secret") });
    if (init?.method === "GET") return Response.json({ subjects: SUBJECTS });
    return website(url.pathname, body);
  });
  return { calls, edited };
}

const command = (subject: string, type = "notes") => ({
  type: 2,
  data: {
    name: "add-resource",
    options: [
      { name: "subject", value: subject },
      { name: "type", value: type },
    ],
  },
});

const submit = (section: string, values: Record<string, string>) => ({
  type: 5,
  data: {
    custom_id: `resource:form:${section}:physics`,
    components: Object.entries(values).map(([custom_id, value]) => ({
      type: 18,
      component: { type: 4, custom_id, value },
    })),
  },
});

const press = (action: string) => ({ type: 3, data: { custom_id: `resource:${action}:abc123` } });

test("turns away people without an allowed role, in every step", async (t) => {
  const { calls } = mockFetch(t, () => Response.json({}));
  for (const step of [command("physics"), submit("notes", { title: "x" }), press("publish"), press("undo")]) {
    const reply = await send(step, ["999"]);
    assert.match(reply.data.content, /Only admins and moderators/);
  }
  const outsider = await send(command("physics"), [MOD], "another-server");
  assert.match(outsider.data.content, /Only admins and moderators/);
  const choices = await send({ ...command("ph"), type: 4 }, ["999"]);
  assert.deepEqual(choices.data.choices, []);
  assert.equal(calls.length, 0);
});

test("lets admins and the extra roles in", async (t) => {
  mockFetch(t, () => Response.json({}));
  for (const role of ["301", "302", MOD, "502"]) {
    assert.equal((await send(command("physics"), [role])).type, 9);
  }
});

test("suggests subjects, best match first", async (t) => {
  mockFetch(t, () => Response.json({}));
  const reply = await send({ ...command("math"), type: 4 });
  assert.equal(reply.type, 8);
  assert.deepEqual(
    reply.data.choices.map((c: { value: string }) => c.value),
    ["mathematics", "further-maths"],
  );
});

test("opens a form within Discord's limits for every type", async (t) => {
  mockFetch(t, () => Response.json({}));
  for (const type of Object.keys(RESOURCE_FORMS)) {
    const { type: callback, data } = await send(command("Further Mathematics", type));
    assert.equal(callback, 9);
    assert.equal(data.custom_id, `resource:form:${type}:further-maths`);
    assert.ok(data.title.length <= 45);
    assert.ok(data.components.length >= 1 && data.components.length <= 5);
    for (const label of data.components) {
      assert.equal(label.type, 18);
      assert.ok(label.label.length <= 45);
    }
  }
});

test("asks for a real subject", async (t) => {
  mockFetch(t, () => Response.json({}));
  assert.match((await send(command("astrology"))).data.content, /couldn't find that subject/);
});

test("shows a preview, and publishes only on the button", async (t) => {
  const { calls, edited } = mockFetch(t, () =>
    Response.json({
      id: "abc123",
      subject: "Physics",
      sectionLabel: "Notes",
      fields: [{ name: "Title", value: "Waves" }],
      alsoIn: ["Worksheets: Waves sheet"],
    }),
  );
  const reply = await send(submit("notes", { title: " Waves ", link: "https://a.test", source: "" }));
  assert.deepEqual(reply, { type: 5, data: { flags: 64 } });

  const message = await edited;
  assert.equal(message.embeds[0].fields[0].value, "Waves");
  assert.match(message.embeds[0].fields[1].value, /Waves sheet/);
  assert.deepEqual(
    message.components[0].components.map((b: { custom_id: string }) => b.custom_id),
    ["resource:publish:abc123", "resource:cancel:abc123"],
  );
  assert.deepEqual(calls, [
    {
      path: "/api/discord/resources",
      secret: "bot-secret",
      body: {
        slug: "physics",
        section: "notes",
        values: { title: "Waves", link: "https://a.test" },
        actor: { id: "777777", username: "mo" },
      },
    },
  ]);
});

test("gives back what was typed when the website refuses it", async (t) => {
  const { edited } = mockFetch(t, () =>
    Response.json({ error: "Link must be a valid URL." }, { status: 400 }),
  );
  await send(submit("notes", { title: "Waves", link: "nope nope" }));
  const message = await edited;
  assert.match(message.content, /Link must be a valid URL\. Nothing was added/);
  assert.deepEqual(message.embeds[0].fields[1], { name: "link", value: "nope nope" });
  assert.deepEqual(message.components, []);
});

test("publish removes the buttons at once, then links the page and offers undo", async (t) => {
  const { calls, edited } = mockFetch(t, () =>
    Response.json({ slug: "physics", subject: "Physics", sectionLabel: "Notes", title: "Waves" }),
  );
  const reply = await send(press("publish"));
  assert.equal(reply.type, 7);
  assert.deepEqual(reply.data.components, []);
  const message = await edited;
  assert.equal(message.embeds[0].url, "https://site.test/resources/physics");
  assert.equal(message.components[0].components[0].custom_id, "resource:undo:abc123");
  assert.equal(calls[0].path, "/api/discord/resources/abc123/publish");
});

test("a failed publish can be retried, and never leaks a server error", async (t) => {
  t.mock.method(console, "error", () => {});
  const { edited } = mockFetch(t, () => new Response("<html>stack</html>", { status: 502 }));
  await send(press("publish"));
  const message = await edited;
  assert.match(message.content, /couldn't confirm/);
  assert.equal(message.components[0].components[0].custom_id, "resource:publish:abc123");
});

test("cancel never calls the website", async (t) => {
  const { calls } = mockFetch(t, () => Response.json({}));
  assert.match((await send(press("cancel"))).data.content, /Cancelled/);
  assert.equal(calls.length, 0);
});

test("ban-appeal commands still need their own settings", async (t) => {
  mockFetch(t, () => Response.json({}));
  await assert.rejects(send({ type: 2, data: { name: "appeals" } }), /503/);
});
