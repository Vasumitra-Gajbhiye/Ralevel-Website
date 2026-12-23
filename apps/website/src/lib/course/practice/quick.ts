// The short set offered after one section of Quick revision. Pure and client-safe.

import { finished, type PracticeSession, questionNumber, setItems } from "./session";
import { sessionHref, setupHref, startHref } from "./urls";

/** One section of one lesson. */
export type SectionScope = { course: string; topic: string; section: string; explicitEdition?: boolean };

export type QuickPracticeOffer = { href: string; label: string; note?: string; setup: string };

/** As short as a set can be: a check after a quick read, not a test. */
export const QUICK_SIZE = 3;

const several = (n: number) => `${n} ${n === 1 ? "question" : "questions"}`;

/**
 * What to offer. `questions` are the ones an ordinary set on this section can
 * use, so the count is the count that opens. `seen` is null until the browser
 * has been read, and then nothing is promised that might not be there.
 */
export function quickPractice(
  { course, topic, section, explicitEdition }: SectionScope,
  questions: readonly string[],
  seen: readonly string[] | null,
  sessions: readonly PracticeSession[],
): QuickPracticeOffer {
  const to = { course, topics: [topic], explicitEdition };
  const setup = setupHref(to);
  // One on exactly this section, already begun. Starting again would replace it.
  const open = sessions.find(
    (s) => s.course === course && s.section === section && s.topics.join() === topic && !finished(s) && s.items.some((item) => item.attempt),
  );
  const number = open ? questionNumber(open) : 0;
  if (open && number) return { href: sessionHref(open.id), label: `Resume question ${number} of ${setItems(open).length}`, setup };
  if (!seen) return { href: startHref({ ...to, section, count: QUICK_SIZE, from: "lesson" }), label: "Try a short set", setup };
  const fresh = questions.filter((id) => !seen.includes(id)).length;
  if (!fresh) {
    return {
      href: startHref({ ...to, section, count: QUICK_SIZE, repeats: true, from: "lesson" }),
      label: `Repeat ${several(Math.min(QUICK_SIZE, questions.length))}`,
      note: "You’ve answered all of these before.",
      setup,
    };
  }
  return {
    href: startHref({ ...to, section, count: QUICK_SIZE, from: "lesson" }),
    label: `Try ${several(Math.min(QUICK_SIZE, fresh))}`,
    ...(fresh < questions.length && { note: `${fresh} new to you on this section.` }),
    setup,
  };
}
