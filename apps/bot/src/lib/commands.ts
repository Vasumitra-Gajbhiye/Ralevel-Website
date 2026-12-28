const DISCORD_API_BASE = "https://discord.com/api/v10";
const RETRY_DELAYS_MS = [2_000, 10_000];

/** Hides /add-resource from regular members. The bot itself checks roles. */
const MANAGE_MESSAGES = String(1 << 13);

/** Every slash command the bot answers. Discord replaces its whole list with this one. */
export const COMMANDS = [
  {
    name: "ping",
    description: "Check if the applications bot is responding",
  },
  {
    name: "appeals",
    description: "List pending ban appeals",
    options: [
      {
        name: "page",
        description: "Page number (15 appeals per page)",
        type: 4,
        required: false,
        min_value: 1,
      },
    ],
  },
  {
    name: "appeal",
    description: "Show a ban appeal by submission ID",
    options: [
      {
        name: "submission_id",
        description: "MongoDB submission ID from the appeal embed footer",
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: "approve-ban-appeal",
    description: "Approve a pending ban appeal submission",
    options: [
      {
        name: "submission_id",
        description: "MongoDB submission ID from the appeal embed footer",
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: "reject-ban-appeal",
    description: "Reject a pending ban appeal submission",
    options: [
      {
        name: "submission_id",
        description: "MongoDB submission ID from the appeal embed footer",
        type: 3,
        required: true,
      },
    ],
  },
  {
    name: "add-resource",
    description: "Add a resource to a subject page on the website",
    default_member_permissions: MANAGE_MESSAGES,
    options: [
      {
        name: "subject",
        description: "Start typing a subject",
        type: 3,
        required: true,
        autocomplete: true,
      },
      {
        name: "type",
        description: "What kind of resource it is",
        type: 3,
        required: true,
        // Values are RESOURCE_FORMS keys in resourceCommand.ts.
        choices: [
          { name: "Notes", value: "notes" },
          { name: "Worksheet", value: "worksheets" },
          { name: "Syllabus", value: "syllabus" },
          { name: "Tool", value: "tools" },
          { name: "Textbook", value: "books" },
          { name: "YouTube channel", value: "youtubeChannel" },
          { name: "YouTube playlist or video", value: "youtubePlaylist" },
        ],
      },
    ],
  },
];

class RegisterError extends Error {
  constructor(
    message: string,
    readonly retry: boolean,
  ) {
    super(message);
  }
}

async function discord(token: string, method: string, path: string, body?: unknown) {
  const response = await fetch(`${DISCORD_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new RegisterError(
      `Discord returned ${response.status} for ${method} ${path}: ${await response.text()}`,
      response.status === 429 || response.status >= 500,
    );
  }
  return response.json();
}

/** Replaces the bot's slash commands in DISCORD_GUILD_ID with COMMANDS. Returns their names. */
export async function registerCommands(): Promise<string[]> {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();
  if (!token || !guildId) {
    throw new RegisterError("DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are required", false);
  }

  const app = (await discord(token, "GET", "/applications/@me")) as { id: string };
  const registered = (await discord(
    token,
    "PUT",
    `/applications/${app.id}/guilds/${guildId}/commands`,
    COMMANDS,
  )) as { name: string }[];
  return registered.map((command) => command.name);
}

/**
 * Run when the live bot starts, so each deploy brings Discord up to date. Never
 * throws: if Discord refuses, the bot keeps running with the commands it had.
 */
export async function registerCommandsOnStart(retryDelays = RETRY_DELAYS_MS): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      const names = await registerCommands();
      console.log(
        `[commands] registered ${names.length}: ${names.map((name) => `/${name}`).join(", ")}`,
      );
      return;
    } catch (err) {
      const canRetry = !(err instanceof RegisterError) || err.retry;
      const delay = canRetry ? retryDelays[attempt] : undefined;
      if (delay === undefined) {
        console.error("[commands] could not register slash commands", err);
        return;
      }
      console.warn(`[commands] registering failed, trying again in ${delay}ms`, err);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
