// Changes waiting to reach a student's account. They stay on the device until
// the server has them, so a lost connection or a closed tab loses nothing.
// Client-safe. A guest has no account, so nothing is queued for them.

import { keyFor, type Owner } from "./owner";
import { opKey, type SyncOp } from "./sync-types";

const OUTBOX_KEY = "ralevel.studyOutbox";
/** Fired on the window when there is something new to send. */
export const OUTBOX_EVENT = "ralevel:study-outbox";

/** Holds the queue when the browser refuses to store it. */
const memory = new Map<string, Record<string, SyncOp>>();

function read(owner: string): Record<string, SyncOp> {
  const held = memory.get(owner);
  if (held) return held;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(keyFor(OUTBOX_KEY, owner)) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, SyncOp>) : {};
  } catch {
    return {};
  }
}

function write(owner: string, queue: Record<string, SyncOp>) {
  try {
    localStorage.setItem(keyFor(OUTBOX_KEY, owner), JSON.stringify(queue));
    memory.delete(owner);
  } catch {
    memory.set(owner, queue);
  }
}

/** Adds changes, each replacing an earlier one about the same thing. */
export function enqueue(owner: Owner, ...ops: SyncOp[]) {
  if (!owner || !ops.length) return;
  write(owner, { ...read(owner), ...Object.fromEntries(ops.map((op) => [opKey(op), op])) });
  window.dispatchEvent(new Event(OUTBOX_EVENT));
}

export const waiting = (owner: string): SyncOp[] => Object.values(read(owner));

/** What the server couldn't read, as whose and which. Only this visit needs to know. */
const refused = new Set<string>();
const refusal = (owner: string, op: SyncOp) => `${owner} ${opKey(op)}`;

/** Takes off a change the server can't read, and remembers that it never arrived. */
export function refuse(owner: string, op: SyncOp) {
  refused.add(refusal(owner, op));
  settle(owner, [op]);
}
export const wasRefused = (owner: string, op: SyncOp) => refused.has(refusal(owner, op));

/** Takes off what was sent. A change made since then stays. */
export function settle(owner: string, sent: readonly SyncOp[]) {
  const queue = read(owner);
  for (const op of sent) {
    const key = opKey(op);
    if (JSON.stringify(queue[key]) === JSON.stringify(op)) delete queue[key];
  }
  write(owner, queue);
}
