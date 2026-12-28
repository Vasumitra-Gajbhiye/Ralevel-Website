/** Shapes and replies shared by everything that handles a Discord interaction. */

export const DISCORD_API_BASE = "https://discord.com/api/v10";
export const EPHEMERAL_FLAG = 1 << 6;

export type InteractionUser = { id: string; username: string };

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Only the person who used the command sees this. */
export function ephemeralMessage(content: string) {
  return { type: 4, data: { content, flags: EPHEMERAL_FLAG } };
}

/** "Thinking…", also visible only to them. Fill it in with editOriginalInteractionResponse. */
export function deferredEphemeralMessage() {
  return { type: 5, data: { flags: EPHEMERAL_FLAG } };
}

export async function editOriginalInteractionResponse(
  applicationId: string,
  token: string,
  message: { content?: string; embeds?: unknown[]; components?: unknown[] },
): Promise<void> {
  const response = await fetch(
    `${DISCORD_API_BASE}/webhooks/${applicationId}/${token}/messages/@original`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    },
  );

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Failed to edit interaction response (${response.status}): ${text.slice(0, 200)}`,
    );
  }
}
