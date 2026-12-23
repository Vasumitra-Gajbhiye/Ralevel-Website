// A list of exactly which version of each section and question a rehearsal
// serves, with a fingerprint of each one's text and marking. It exists because
// the rehearsal database holds nothing on disk: restarting the test service,
// or seeding with --reset, loses every approval and note made in the site. A
// list written before that can be compared with what is served afterwards.
//
// It holds no text, no answer, no name and no account. It also holds no
// approval, on purpose: a file anyone can write must never be able to say that
// something was reviewed. A reviewer's signature names a digest from this
// list. The list never names a reviewer.

import { createHash } from "node:crypto";
import { COURSE } from "./accounts";
import { FIXTURE_VERSION, PILOT_TOPIC } from "./content";
import { connectRehearsal } from "./seed";
import type { RehearsalTarget } from "./target";

export type ManifestItem = { id: string; kind: "section" | "question" | "smaller"; revision: number; hash: string };

export type Manifest = {
  what: string;
  course: string;
  topic: string;
  years: string;
  fixture: number;
  items: ManifestItem[];
  /** One fingerprint of every line above. Two lists with the same digest serve the same text and marking. */
  digest: string;
};

export const MANIFEST_WHAT =
  "Versions served by a Physics 9702 rehearsal. This list names versions only. It is not evidence that anyone reviewed or approved them, and nothing reads it as such.";

const sha = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);

type Served = readonly { id: string; revision: number; body: unknown }[];

/** Pure: the list for these served sections, questions and smaller steps. Order never matters. */
export function manifestOf(years: string, sections: Served, questions: Served, smaller: Served = []): Manifest {
  const items: ManifestItem[] = [
    ...sections.map((s) => ({ id: `section:${s.id}`, kind: "section" as const, revision: s.revision, hash: sha(s.body) })),
    ...questions.map((q) => ({ id: `question:${q.id}`, kind: "question" as const, revision: q.revision, hash: sha(q.body) })),
    ...smaller.map((s) => ({ id: `smaller:${s.id}`, kind: "smaller" as const, revision: s.revision, hash: sha(s.body) })),
  ].sort((a, b) => a.id.localeCompare(b.id));
  return {
    what: MANIFEST_WHAT,
    course: COURSE,
    topic: PILOT_TOPIC,
    years,
    fixture: FIXTURE_VERSION,
    items,
    digest: sha(items.map((i) => `${i.id}@${i.revision}#${i.hash}`)),
  };
}

/** What this database would serve to students now, staff changes included. Reads only. */
export async function buildManifest(target: RehearsalTarget): Promise<Manifest> {
  await connectRehearsal(target);
  const { practiceCourse, currentQuestions } = await import("@/lib/course/practice/bank");
  const live = await practiceCourse(COURSE);
  if (!live) throw new Error("The pilot is off, so nothing is served. Run this through pnpm pilot:manifest.");
  const lesson = live.lessons.find((l) => l.topicId === PILOT_TOPIC);
  const bank = live.banks.find((b) => b.topicId === PILOT_TOPIC);
  return manifestOf(
    live.edition.years,
    (lesson?.sections ?? []).map((s, i) => ({ id: s.id, revision: s.revision ?? 1, body: { ...(i === 0 && { opening: lesson!.opening }), blocks: s.blocks, quick: s.quick } })),
    (bank ? currentQuestions(bank) : []).map(({ id, revision, review: _review, withdrawn: _withdrawn, ...body }) => ({ id, revision, body })),
    Object.entries(bank?.smaller ?? {}).map(([id, { revision, review: _review, ...body }]) => ({ id, revision, body })),
  );
}
