// The way back from the notes to the question that sent a student there.
//
// Following “Read …” from a question leaves the set. Without this the student
// lands in the middle of a lesson with nothing to say where they came from
// (FLOW-03 in the student experience audit). The reference is kept for this
// tab only, belongs to one owner, and holds no answer: only which set, which
// question and which lesson address. The set itself is found again on the
// device and decides what the way back is called. Client-safe.

import { keyFor, type Owner } from "@/lib/study/owner";
import { returnPath } from "../return";
import { finished, type PracticeSession, setItems } from "./session";
import { sessionHref } from "./urls";

export type ReturnTo = {
  /** The set's ID on this device. */
  session: string;
  /** The question the student was on. */
  question: string;
  /** The lesson address the link pointed at, with its place: `/learn/…#negative-acceleration`. */
  href: string;
  at: number;
};

const KEY = "ralevel.practiceReturn";
/** Long enough to read an explanation. Short enough that a later, unrelated visit isn't offered an old set. */
export const RETURN_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** Stored text to a reference, or null if it is malformed, too old or points anywhere but a course page here. */
export function parseReturn(raw: string | null, now: number): ReturnTo | null {
  try {
    const v = JSON.parse(raw ?? "null") as ReturnTo | null;
    if (!v || typeof v !== "object") return null;
    if (typeof v.session !== "string" || !ID.test(v.session)) return null;
    if (typeof v.question !== "string" || !ID.test(v.question)) return null;
    if (typeof v.href !== "string" || returnPath(v.href) !== v.href) return null;
    if (typeof v.at !== "number" || v.at > now || now - v.at > RETURN_MAX_AGE_MS) return null;
    return { session: v.session, question: v.question, href: v.href, at: v.at };
  } catch {
    return null;
  }
}

export function rememberReturn(owner: Owner, to: Omit<ReturnTo, "at">, now: number) {
  try {
    sessionStorage.setItem(keyFor(KEY, owner), JSON.stringify({ ...to, at: now }));
  } catch {
    /* The notes still open. Only the way back is missing. */
  }
}

export function peekReturn(owner: Owner, now: number): ReturnTo | null {
  try {
    return parseReturn(sessionStorage.getItem(keyFor(KEY, owner)), now);
  } catch {
    return null;
  }
}

export function clearReturn(owner: Owner) {
  try {
    sessionStorage.removeItem(keyFor(KEY, owner));
  } catch {
    /* Nothing was kept. */
  }
}

const pathOf = (href: string) => href.split(/[?#]/)[0];

export type ReturnOffer = {
  href: string;
  label: string;
  /** The ID of the part of the lesson the student was sent to, to show the way back beside it. */
  beside: string | null;
};

/**
 * What the notes offer, or null when there is nothing honest to offer: the
 * reference is for another lesson, the set is no longer on this device, or the
 * question was taken out of it. The set, not the reference, says where it is.
 */
export function returnOffer(to: ReturnTo | null, sessions: readonly PracticeSession[], path: string): ReturnOffer | null {
  if (!to || pathOf(to.href) !== path) return null;
  const session = sessions.find((s) => s.id === to.session);
  const asked = session?.items.find((i) => i.ref.id === to.question);
  if (!session || !asked || asked.withdrawn) return null;
  const beside = to.href.includes("#") ? to.href.slice(to.href.indexOf("#") + 1) : null;
  const href = sessionHref(session.id);
  if (finished(session)) return { href, label: "Back to your results", beside };
  // Where the set is now, which is the question it opens at. Usually the one they left.
  const current = session.items[session.index];
  const own = setItems(session);
  const number = own.indexOf(current) + 1;
  // An extra question after a miss has no number of its own in the set.
  return { href, label: number ? `Return to question ${number} of ${own.length}` : "Return to your question", beside };
}

/** “Back to Motion graphs” for a set on one section, or the lesson's name for a mixed set. */
export function lessonReturn(
  lesson: { topicId: string; title: string; href: string; sections: Record<string, string> },
  section: string | undefined,
): { href: string; label: string } {
  const title = section ? lesson.sections[section] : undefined;
  return title ? { href: `${lesson.href}#${section}`, label: `Back to ${title}` } : { href: lesson.href, label: `Back to ${lesson.topicId} ${lesson.title}` };
}
