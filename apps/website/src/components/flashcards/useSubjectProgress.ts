"use client";

import { usePersonal } from "@/components/personal/usePersonal";
import type { DeckProgress } from "@/lib/flashcards/stats";

/** Where a student's progress in every subject comes from. The end of the address is the subject. */
export const PROGRESS_URL = "/api/flashcards/progress/";

/** The signed-in student's started decks, by slug. A subject and its decks share one answer, so opening a deck doesn't wait. */
export const useSubjectProgress = (subject: string) =>
  usePersonal<Record<string, DeckProgress>>(PROGRESS_URL + subject, { keep: true });
