/**
 * Register the applications bot's slash commands: ban appeals and /add-resource.
 *
 * Usage:
 *   pnpm --filter website register-discord-appeal-commands
 *
 * Loads apps/website/.env then .env.local (local overrides).
 * Needs DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID.
 */
import { config as loadEnv } from "dotenv";
import path from "node:path";

loadEnv({ path: path.resolve(__dirname, "../.env") });
loadEnv({ path: path.resolve(__dirname, "../.env.local"), override: true });

const DISCORD_API_BASE = "https://discord.com/api/v10";

/** Hides /add-resource from regular members. The bot itself checks roles. */
const MANAGE_MESSAGES = String(1 << 13);

const COMMANDS = [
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
        // Values are RESOURCE_FORMS keys in apps/bot/src/lib/resourceCommand.ts.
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

async function main() {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const guildId = process.env.DISCORD_GUILD_ID?.trim();

  if (!token || !clientId || !guildId) {
    throw new Error(
      "DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, and DISCORD_GUILD_ID are required",
    );
  }

  const response = await fetch(
    `${DISCORD_API_BASE}/applications/${clientId}/guilds/${guildId}/commands`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bot ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(COMMANDS),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Failed to register commands (${response.status}): ${body}`);
  }

  const registered = await response.json();
  console.log(`Registered ${registered.length} slash commands:`);
  for (const cmd of registered) {
    console.log(`- /${cmd.name}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
