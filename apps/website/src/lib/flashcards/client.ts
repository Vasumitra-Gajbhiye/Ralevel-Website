// Browser calls to the flashcards admin API.

import type {
  CardInput,
  DeckAction,
  DeckInput,
  DeckSource,
  DeckUpdate,
} from "@/lib/validation/flashcards";

const BASE = "/api/admin/flashcards";

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    method,
    ...(body === undefined
      ? {}
      : isForm
        ? { body }
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "Something went wrong");
  return data as T;
}

type Saved = { id: string; revision: number; cardIds: string[]; warnings: string[] };

export const flashcardsApi = {
  create: (input: Partial<DeckInput> & Pick<DeckInput, "subject" | "title">) =>
    send<Saved>("POST", "/decks", input),
  save: (id: string, input: DeckUpdate) => send<Saved>("PATCH", `/decks/${id}`, input),
  /** Adds cards to the end of a deck. */
  addCards: (id: string, input: { cards: CardInput[]; source: DeckSource }) =>
    send<Saved>("POST", `/decks/${id}/cards`, input),
  act: (id: string, action: DeckAction, revision: number, note = "") =>
    send<{ revision: number }>("POST", `/decks/${id}/action`, { action, revision, note }),
  reviewOutline: (
    id: string,
    body: { action: "approve" | "send_back"; revision: number; note?: string },
  ) => send("POST", `/outlines/${id}`, body),
  addPlan: (plan: {
    subject: string;
    board: string;
    level: string;
    code: string;
    cardsPerPoint: number;
  }) => send("POST", "/plans", plan),
  setPlanActive: (id: string, active: boolean) => send("PATCH", `/plans/${id}`, { active }),
  pauseDuet: (paused: boolean) => send("POST", "/pause", { paused }),
  remove: (id: string) => send("DELETE", `/decks/${id}`, {}),
  async uploadImage(file: File): Promise<string> {
    const form = new FormData();
    form.append("file", file);
    return (await send<{ path: string }>("POST", "/upload-image", form)).path;
  },
};

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";
