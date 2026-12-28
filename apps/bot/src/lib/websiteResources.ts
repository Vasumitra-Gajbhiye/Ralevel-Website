import { getWebsiteApiUrl } from "../config.js";

/** Calls to the website's /api/discord/resources, which owns the resource pages. */

export type ResourceSubject = { slug: string; subject: string };

export type ResourcePreview = {
  id: string;
  subject: string;
  sectionLabel: string;
  fields: { name: string; value: string }[];
  /** Other sections of the page that already have this link. */
  alsoIn: string[];
};

export type ResourceChange = {
  slug: string;
  subject: string;
  sectionLabel: string;
  title: string;
};

type Actor = { id: string; username: string };

/** The website said no, with a reason that's fine to show. */
export class WebsiteError extends Error {}

async function call<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
  const response = await fetch(`${getWebsiteApiUrl()}/api/discord/resources${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-bot-secret": process.env.INTERNAL_BOT_SECRET?.trim() ?? "",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = (await response.json().catch(() => null)) as (T & { error?: unknown }) | null;
  if (response.ok && data) return data;
  if (response.status !== 401 && typeof data?.error === "string") {
    throw new WebsiteError(data.error);
  }
  throw new Error(`Website returned ${response.status} for /api/discord/resources${path}`);
}

const SUBJECTS_TTL_MS = 5 * 60 * 1000;
let subjects: { list: ResourceSubject[]; loadedAt: number } | null = null;

/** Discord gives autocomplete and forms 3 seconds, so this is cached and gives up early. */
export async function getResourceSubjects(): Promise<ResourceSubject[]> {
  if (subjects && Date.now() - subjects.loadedAt < SUBJECTS_TTL_MS) return subjects.list;
  try {
    const { subjects: list } = await call<{ subjects: ResourceSubject[] }>("", undefined, 2000);
    subjects = { list, loadedAt: Date.now() };
    return list;
  } catch (err) {
    if (subjects) return subjects.list;
    throw err;
  }
}

const WRITE_TIMEOUT_MS = 20_000;

export const prepareResource = (input: {
  slug: string;
  section: string;
  values: Record<string, string>;
  actor: Actor;
}) => call<ResourcePreview>("", input, WRITE_TIMEOUT_MS);

export const publishResource = (id: string, actor: Actor) =>
  call<ResourceChange>(`/${id}/publish`, { actor }, WRITE_TIMEOUT_MS);

export const undoResource = (id: string, actor: Actor) =>
  call<ResourceChange>(`/${id}/undo`, { actor }, WRITE_TIMEOUT_MS);
