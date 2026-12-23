// Shared by the study tests. Not a test file.
import { vi } from "vitest";
import type { Reading } from "@/lib/course/reading";
import type { SavedSection } from "@/lib/course/saved";
import type { SyncOp } from "../sync-types";

/** A browser's storage and window, with a record of the events fired. */
export function fakeBrowser({ throwOnSet = false, throwOnGet = false } = {}) {
  const data = new Map<string, string>();
  const events: string[] = [];
  const state = { throwOnSet, throwOnGet };
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => {
      if (state.throwOnGet) throw new DOMException("blocked", "SecurityError");
      return data.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (state.throwOnSet) throw new DOMException("full", "QuotaExceededError");
      data.set(key, value);
    },
    removeItem: (key: string) => void data.delete(key),
  });
  vi.stubGlobal("window", { dispatchEvent: (event: Event) => void events.push(event.type) });
  return { data, events, state };
}

export const COURSE_ID = "cambridge/physics/9702";
export const COURSE_KEY = "cambridge/physics/9702/2025-2027";

export const reading = (over: Partial<Reading> = {}): Reading => ({
  path: "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion",
  title: "2.1 Equations of motion",
  topicId: "2.1",
  at: 100,
  ...over,
});

export const saved = (over: Partial<SavedSection> = {}): SavedSection => ({
  course: COURSE_KEY,
  topicId: "2.1",
  section: "motion-graphs",
  revision: 1,
  title: "Motion graphs",
  lesson: "2.1 Equations of motion",
  at: 100,
  ...over,
});

export const readOp = (topicId: string, read: boolean, at: number, course = COURSE_ID): SyncOp => ({ type: "read", course, topicId, read, at });
export const pageOp = (page: string, done: boolean, at: number, course = COURSE_ID): SyncOp => ({ type: "page", course, topicId: "2.1", page, done, at });
export const placeOp = (reading: Reading | null, at: number, course = COURSE_ID): SyncOp => ({ type: "place", course, reading, at });
export const saveOp = (item: SavedSection, on: boolean, at: number): SyncOp => ({ type: "save", item, saved: on, at });
