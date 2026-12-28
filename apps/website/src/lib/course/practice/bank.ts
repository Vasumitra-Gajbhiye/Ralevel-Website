import "server-only";

// Everything the practice pages and routes may read from the question banks.
// Answers leave here only through `check`.

import { isApproved } from "../adapter";
import { freshCourse, liveCourse, type LiveCourse } from "../content/live";
import { explanationUrl } from "../lessons/pages";
import { pilotEntry } from "../pilot";
import { COURSE_ENTRIES, findEntry, type CourseEntry } from "../registry";
import { checkRefs } from "../questions/placed";
import type { Question, QuestionBank } from "../questions/types";
import { lessonUrl } from "../urls";
import { setupHref } from "./urls";
import { grade } from "./grade";
import { toHtml } from "./html";
import { pickLike, pickReview, pickSet, pickSimilar, shuffle, type Picked } from "./pick";
import type {
  AnswerInput,
  CheckResult,
  LessonRef,
  PlacedCheck,
  PublicQuestion,
  QuestionRef,
  QuestionSummary,
  SetRequest,
  SetResponse,
  WithdrawnQuestion,
} from "./types";

// Whether practice exists is known from the code. Which questions it has comes
// from reviewed content, so everything below needs a `LiveCourse`.

/** An edition that has practice, or null. */
export function practiceEntry(key: string): CourseEntry | null {
  const entry = findEntry(key);
  return entry && pilotEntry(entry.edition) ? entry : null;
}

/** An edition's practice with the questions students may use now, or null. */
export async function practiceCourse(key: string): Promise<LiveCourse | null> {
  const entry = practiceEntry(key);
  return entry && liveCourse(entry);
}

/** The same, read from the database now. For marking, and for deciding whether an answer counts. */
export async function markingCourse(key: string): Promise<LiveCourse | null> {
  const entry = practiceEntry(key);
  return entry && freshCourse(entry);
}

/** Every edition that has practice. */
export const practiceEntries = () => COURSE_ENTRIES.filter((entry) => practiceEntry(entry.edition.key));

/** Practice on these topics, or null when the course has none of its own questions for them. */
export async function practiceHrefFor(course: { board: string; subject: string; code: string }, topics: readonly string[]) {
  const entry = pilotEntry(course);
  if (!entry) return null;
  const live = await liveCourse(entry);
  const ready = topics.filter((topic) => summaries(live, [topic]).length);
  return ready.length ? setupHref({ course: entry.edition.key, topics: ready }) : null;
}

const skillOf = (bank: QuestionBank, id: string) => bank.skills.find((skill) => skill.id === id)!;

/** The newest revision of each question that hasn't been withdrawn. */
export function currentQuestions(bank: QuestionBank): Question[] {
  const newest = new Map<string, Question>();
  for (const q of bank.questions) {
    const known = newest.get(q.id);
    if (!known || q.revision > known.revision) newest.set(q.id, q);
  }
  return [...newest.values()].filter((q) => !q.withdrawn);
}

/** Current questions in lesson order, without their text, including those kept back. */
export const allSummaries = (entry: LiveCourse, topics?: readonly string[], banks: readonly QuestionBank[] = entry.banks) =>
  summariesOf(banks, topics);

function summariesOf(banks: readonly QuestionBank[], topics?: readonly string[]): QuestionSummary[] {
  return banks
    .filter((bank) => !topics || topics.includes(bank.topicId))
    .flatMap((bank) => {
      const checks = checkRefs(bank);
      return currentQuestions(bank).map((q) => ({
        id: q.id,
        revision: q.revision,
        topicId: q.topicId,
        section: skillOf(bank, q.skill).section,
        skill: q.skill,
        format: q.format,
        check: checks.includes(q.id),
        reserve: bank.reserves[q.skill] === q.id,
      }));
    });
}

/** The questions ordinary practice can use. Every count a student sees comes from these. */
export const summaries = (...args: Parameters<typeof allSummaries>) => allSummaries(...args).filter((q) => !q.reserve);

/**
 * Whether the revision a student answered has been withdrawn. A corrected
 * question comes back as a new revision, and answers to the old one still
 * don't count.
 */
export function isWithdrawn(entry: LiveCourse, id: string, revision: number, banks: readonly QuestionBank[] = entry.banks) {
  return find(banks, id, revision)?.withdrawn ?? true;
}

/** A skill's name and where the notes explain it, or null when it isn't in the course. */
export function skillInfo(
  entry: LiveCourse,
  id: string,
  explicitEdition = false,
  banks: readonly QuestionBank[] = entry.banks,
) {
  for (const bank of banks) {
    const skill = bank.skills.find((s) => s.id === id);
    if (!skill) continue;
    // A skill can be left with no questions while they are being fixed.
    const source = bank.questions.find((q) => q.id === bank.reserves[id]) ?? bank.questions.find((q) => q.skill === id);
    const plan = entry.associations.lessons.find((l) => l.topicId === bank.topicId)?.sections.find((s) => s.id === skill.section);
    const { title, block } = source?.explain ?? { title: plan?.title ?? skill.title, block: skill.section };
    return {
      id,
      title: skill.title,
      topicId: bank.topicId,
      section: skill.section,
      explain: { title, href: explanationUrl(entry, bank.topicId, block, explicitEdition) },
      mixUp: (key?: string) => bank.misconceptions.find((m) => m.id === key)?.said,
    };
  }
  return null;
}

export function find(banks: readonly QuestionBank[], id: string, revision: number) {
  for (const bank of banks) {
    const question = bank.questions.find((q) => q.id === id && q.revision === revision);
    if (!question) continue;
    // Withdrawing any later revision for a serious error takes out earlier ones too.
    const withdrawn = bank.questions.some((q) => q.id === id && q.revision >= revision && q.withdrawn);
    return { bank, question, withdrawn };
  }
  return null;
}

export function toPublic(bank: QuestionBank, q: Question, order?: string[]): PublicQuestion {
  const shared = {
    id: q.id,
    revision: q.revision,
    topicId: q.topicId,
    section: skillOf(bank, q.skill).section,
    skill: q.skill,
    prompt: toHtml(q.prompt),
    hint: toHtml(q.hint),
    ...(q.picture && { picture: q.picture }),
    ...(q.graph && { graph: q.graph }),
    ...(q.chart && { chart: q.chart }),
    approved: isApproved(q.review),
  };
  if (q.format === "number") return { ...shared, format: "number", units: [...q.units] };
  // An order that doesn't match the choices exactly is ignored.
  const ids = q.choices.map((c) => c.id as string);
  const valid = order?.length === ids.length && ids.every((id) => order.includes(id));
  const shown = valid ? order : ids;
  return {
    ...shared,
    format: "choice",
    order: shown,
    choices: shown.map((id) => {
      const { md, chart, picture } = q.choices.find((c) => c.id === id)!;
      return { id, html: toHtml(md), ...(picture && { picture }), ...(chart && { chart }) };
    }),
  };
}

/** A question's exact revision and choice order, fixed for one set. */
function makeRef(banks: readonly QuestionBank[], id: string, revision: number, random: () => number): QuestionRef {
  const { question } = find(banks, id, revision)!;
  if (question.format === "number") return { id, revision };
  const ids = question.choices.map((c) => c.id);
  return { id, revision, order: question.ordered ? ids : shuffle(ids, random) };
}

export function readQuestions(
  entry: LiveCourse,
  refs: readonly QuestionRef[],
  banks: readonly QuestionBank[] = entry.banks,
): (PublicQuestion | WithdrawnQuestion)[] {
  return refs.map(({ id, revision, order }) => {
    const found = find(banks, id, revision);
    return found && !found.withdrawn ? toPublic(found.bank, found.question, order) : { id, revision, withdrawn: true };
  });
}

export function lessonRefs(entry: CourseEntry, topics: readonly string[], explicitEdition = false): LessonRef[] {
  const all = entry.edition.chapters.flatMap((chapter) => chapter.topics);
  return topics.flatMap((topicId) => {
    const topic = all.find((t) => t.id === topicId);
    const href = topic && lessonUrl(entry, topicId, { explicitEdition });
    const plan = entry.associations.lessons.find((lesson) => lesson.topicId === topicId);
    const sections = Object.fromEntries((plan?.sections ?? []).map(({ id, title }) => [id, title]));
    return href ? [{ topicId, title: topic.title, href, sections }] : [];
  });
}

const respond = (
  entry: LiveCourse,
  picked: readonly Picked[],
  { topics, explicitEdition }: Pick<SetRequest, "topics" | "explicitEdition">,
  random: () => number,
  banks: readonly QuestionBank[],
  available: number,
): SetResponse => {
  const items = picked.map(({ question, seen }) => ({
    ref: makeRef(banks, question.id, question.revision, random),
    section: question.section,
    skill: question.skill,
    seen,
  }));
  return {
    items,
    questions: readQuestions(entry, items.map((i) => i.ref), banks).filter((q): q is PublicQuestion => !("withdrawn" in q)),
    lessons: lessonRefs(entry, topics, explicitEdition),
    available,
  };
};

/** A new set. It may be shorter than asked for, or empty, but is never padded. */
export function makeSet(
  entry: LiveCourse,
  request: Omit<SetRequest, "course">,
  random: () => number = Math.random,
  banks: readonly QuestionBank[] = entry.banks,
): SetResponse {
  if (request.review) {
    const all = allSummaries(entry, request.topics, banks);
    const picked = pickReview(all, request.review, request, random);
    const skills = [...new Set(request.review)].filter((skill) => all.some((q) => q.skill === skill));
    const gaps = skills.flatMap((skill) => {
      if (picked.some((p) => p.question.skill === skill) || all.some((q) => q.skill === skill && !request.seen.includes(q.id))) return [];
      const { title, explain } = skillInfo(entry, skill, request.explicitEdition, banks)!;
      return [{ skill, title, explain }];
    });
    const response = respond(entry, picked, request, random, banks, skills.length);
    // A repeat is practice. Only a new question is a check of the idea.
    return { ...response, items: response.items.map((item) => (item.seen === "new" ? { ...item, review: true } : item)), gaps };
  }
  const pool = summaries(entry, request.topics, banks).filter((q) => !request.section || q.section === request.section);
  const picked = request.like?.length
    ? pickLike(pool, request.like, request, random)
    : pickSet(pool, request, random);
  return respond(entry, picked, request, random, banks, pool.length);
}

/** Another question on the same idea as `id`, or an empty set. */
export function makeSimilar(
  entry: LiveCourse,
  { id, seen, current, explicitEdition }: { id: string; seen: string[]; current: string[]; explicitEdition?: boolean },
  random: () => number = Math.random,
  banks: readonly QuestionBank[] = entry.banks,
): SetResponse {
  const picked = pickSimilar(allSummaries(entry, undefined, banks), id, { seen, current }, random);
  return respond(entry, picked ? [picked] : [], { topics: picked ? [picked.question.topicId] : [], explicitEdition }, random, banks, picked ? 1 : 0);
}

type Asked = { answer: AnswerInput; submission: string; seen: string[]; current: string[]; explicitEdition?: boolean };

/** Marks an answer against the exact revision shown. Null when it has been withdrawn. */
export function check(
  entry: LiveCourse,
  { id, revision, ...asked }: Asked & { id: string; revision: number },
  banks: readonly QuestionBank[] = entry.banks,
): CheckResult | null {
  const found = find(banks, id, revision);
  return !found || found.withdrawn ? null : respondTo(entry, found, asked, banks);
}

/** Marks one question and says why. Also shows staff what a student would see before anything is approved. */
export function respondTo(
  entry: CourseEntry,
  { bank, question: q }: { bank: QuestionBank; question: Question },
  { answer, submission, seen, current, explicitEdition }: Asked,
  banks: readonly QuestionBank[],
): CheckResult {
  const { id } = q;
  const result = grade(q, answer);
  if (!result.valid) return result;
  const skill = skillOf(bank, q.skill);
  const misconception = bank.misconceptions.find((m) => m.id === result.misconception);
  const pool = summariesOf(banks);
  const similar = pickSimilar(pool, id, { seen, current }, () => 0);
  const smaller = result.correct ? undefined : bank.smaller?.[q.skill];
  // Beyond the similar question, which the student may answer straight away.
  const later = pool.filter((s) => s.skill === q.skill && ![id, ...seen, ...current].includes(s.id)).length > (similar?.seen === "new" ? 1 : 0);
  return {
    valid: true,
    submission,
    feedback: {
      correct: result.correct,
      reply: toHtml(result.reply),
      answer: toHtml(q.format === "choice" ? q.choices.find((c) => c.id === q.answer)!.md : q.answer.md),
      ...(q.format === "choice" && { answerChoice: q.answer }),
      solution: q.solution.map(({ title, md }) => ({ title, html: toHtml(md) })),
      explain: { title: q.explain.title, href: explanationUrl(entry, q.topicId, q.explain.block, explicitEdition) },
      skill: { id: skill.id, title: skill.title },
      ...(q.reveal && { reveal: q.reveal }),
      similar: similar?.seen ?? null,
      later: !result.correct && later,
      ...(smaller && {
        smaller: {
          prompt: toHtml(smaller.prompt),
          choices: smaller.choices.map(({ md, reply, right }) => ({ html: toHtml(md), reply: toHtml(reply), right: !!right })),
        },
      }),
      ...(misconception && { misconception: { id: misconception.id, label: misconception.label } }),
    },
  };
}

/** A lesson's own questions for one section, in reading order. Any that can't be used now are left out. */
export function sectionChecks(entry: LiveCourse, topicId: string, section: string): PlacedCheck[] {
  const bank = entry.banks.find((b) => b.topicId === topicId);
  if (!bank) return [];
  const current = currentQuestions(bank);
  return (bank.checks[section] ?? []).flatMap(({ question: id, ...placed }) => {
    const question = current.find((q) => q.id === id);
    return question ? [{ question: toPublic(bank, question), ...placed }] : [];
  });
}
