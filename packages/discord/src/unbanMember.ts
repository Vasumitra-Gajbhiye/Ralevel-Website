import { DiscordApiError } from "./sendMessage";

const DISCORD_API_BASE = "https://discord.com/api/v10";

export async function unbanMember(
  botToken: string,
  guildId: string,
  userId: string,
): Promise<void> {
  const response = await fetch(
    `${DISCORD_API_BASE}/guilds/${guildId}/bans/${userId}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bot ${botToken}`,
      },
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (response.ok) return;

  const body = await response.text();
  if (response.status === 404) {
    try {
      if (JSON.parse(body).code === 10026) return; // Unknown Ban: already unbanned
    } catch {
      // Preserve the original Discord error if its body is not JSON.
    }
  }
  throw new DiscordApiError("Failed to unban member", response.status, body);
}
