/** What a staff route said. `problems` lists what to fix, and `code` is "stale" when someone else got there first. */
export type Reply<T> = { ok: true; data: T } | { ok: false; error: string; problems?: string[]; code?: string };

export async function postStaff<T = { version: number }>(path: "items" | "preview" | "reports" | "drafts" | "pilot" | "refresh", body: unknown): Promise<Reply<T>> {
  try {
    const res = await fetch(`/api/admin/courses/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data) return { ok: true, data };
    if (!data?.error && res.status === 403) return { ok: false, error: "You don’t have access to do that. If you did a moment ago, sign in again." };
    if (!data?.error && res.status === 429) return { ok: false, error: "That was a lot at once. Wait a minute, then try again." };
    return { ok: false, error: "Something went wrong. Nothing was changed.", ...(data as object | null) };
  } catch {
    return { ok: false, error: "Couldn’t reach the site. Check your connection and try again." };
  }
}
