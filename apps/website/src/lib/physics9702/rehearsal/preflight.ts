// Collects the facts `checks.ts` judges, from the rehearsal database and,
// when asked, from a site running on this computer. Reads only: nothing here
// writes to the database or to the site.

import fs from "node:fs";
import path from "node:path";
import { analyticsPolicy, type AnalyticsEnv } from "@/lib/analytics/policy";
import { ACCOUNTS, COURSE, isSyntheticEmail } from "./accounts";
import { evaluate, passed, type CheckResult, type Facts } from "./checks";
import { DECKS, FIXTURE_VERSION, fixtureId, GLOSSARY, LIBRARY, PILOT_TOPIC, TOPICS } from "./content";
import { rehearsalEnv } from "./env";
import { connectRehearsal, models } from "./seed";
import type { RehearsalTarget } from "./target";
import type { Manifest } from "./manifest";
import type { ServerView } from "./view-types";

const WEBSITE = path.resolve(__dirname, "../../../..");
const LESSON_PATH = "/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion";
const COURSE_PATH = "/learn/cambridge/as-level/physics/9702";

/** Reads KEY=value lines for the few names we need. Values are used, never printed. */
function envFiles(names: readonly string[]): Record<string, string> {
  const found: Record<string, string> = {};
  // Later files win, as they do for Next.
  for (const file of [".env", ".env.development", ".env.local", ".env.development.local"]) {
    const full = path.join(WEBSITE, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (match && names.includes(match[1])) found[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  return found;
}

const sameKey = (a: Record<string, unknown>, b: Record<string, unknown>) => JSON.stringify(a) === JSON.stringify(b);

export async function collectFacts(target: RehearsalTarget): Promise<Facts> {
  // Loading a model normally builds its indexes and collection. A preflight only looks.
  const { default: goose } = await import("mongoose");
  goose.set("autoIndex", false);
  goose.set("autoCreate", false);
  const mongoose = await connectRehearsal(target);
  const db = mongoose.connection.db!;
  const declared = Object.values(await models());

  /* The site's own switches, as it will read them. */
  const overrides = rehearsalEnv(target);
  const files = envFiles(["NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", "NEXT_PUBLIC_ENABLE_DEV_ANALYTICS", "REDIS_ENABLED"]);
  const env: AnalyticsEnv = { NODE_ENV: "development", ...files, ...overrides };
  const analytics = analyticsPolicy(env);
  const analyticsWorstCase = analyticsPolicy({ ...env, NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: "phc_example", NEXT_PUBLIC_ENABLE_DEV_ANALYTICS: "true" });

  const { physicsPilotEnabled } = await import("@/lib/physics9702/pilot");
  const pilotFor = (examYear: number) => physicsPilotEnabled({ board: "cambridge", level: "as-level", subject: "physics", code: "9702", examYear });

  /* The course, through the same joins the pages use. */
  const { findEntry } = await import("@/lib/course/registry");
  const { routeFor } = await import("@/lib/course/urls");
  const { legacyTopicFor } = await import("@/lib/course/adapter");
  const { normalizeBoard, sortBySyllabusId } = await import("@/lib/course/ids");
  const entry = findEntry(COURSE);
  if (!entry) throw new Error(`The code has no edition ${COURSE}.`);
  const route = routeFor(entry, PILOT_TOPIC);
  type Row = { board: string; level: string; subject: string; code: string; chapterSlug: string; slug: string; topicId: string; title: string };
  const rows = (await db.collection("topics").find({ subject: "physics", code: "9702", published: true }).toArray()) as unknown as Row[];
  const published = rows.filter((row) => normalizeBoard(row.board) === entry.edition.board);

  /* What students would be served, staff changes included. */
  const { practiceCourse, currentQuestions } = await import("@/lib/course/practice/bank");
  const { checkRefs } = await import("@/lib/course/questions/placed");
  const { isApproved } = await import("@/lib/course/adapter");
  const live = await practiceCourse(COURSE);
  const lessonRevision = live?.lessons.find((l) => l.topicId === PILOT_TOPIC);
  const bank = live?.banks.find((b) => b.topicId === PILOT_TOPIC);
  const plan = entry.associations.lessons.find((l) => l.topicId === PILOT_TOPIC);
  const current = bank ? currentQuestions(bank) : [];
  const reserveIds = new Set(Object.values(bank?.reserves ?? {}));
  const checks = bank ? checkRefs(bank) : [];

  const { hiddenUpTo, latestRevision, liveRevision } = await import("@/lib/course/content/types");
  const stored = await db.collection("courseitems").find({ course: COURSE }).toArray();

  /*
   * How far each syllabus point has got. This is the staff gate's own function,
   * reading the same items and the same open reports, so the two cannot differ.
   */
  const { PART_NAMES } = await import("@/lib/course/content/coverage");
  const { courseReadiness } = await import("@/lib/course/pilot-study-server");
  const readiness = await courseReadiness(entry);
  const pointList = readiness.points.filter((p) => p.id.startsWith(`${PILOT_TOPIC}.`));
  const reportRows = (await db.collection("lessonreports").find({ course: COURSE }).project({ status: 1 }).toArray()) as unknown as { status?: string }[];
  const closedReports = reportRows.filter((r) => r.status === "fixed" || r.status === "dismissed").length;

  /* Saved answers and sets that name a revision older than the one now served. */
  const newest = new Map(current.map((q) => [q.id, q.revision]));
  const attemptRows = (await db.collection("practiceattempts").find({ course: COURSE }).project({ question: 1, revision: 1 }).toArray()) as unknown as { question: string; revision: number }[];
  const olderAnswers = attemptRows.filter((a) => (newest.get(a.question) ?? 0) > a.revision);

  /* Glossary words the lesson really links to. */
  const needed = [...new Set([...JSON.stringify(lessonRevision ?? {}).matchAll(/\(glossary:([a-z0-9-]+)\)/g)].map((m) => m[1]))].sort();
  const glossary = await db.collection("glossaries").find({ subject: "physics", code: "9702" }).project({ slug: 1 }).toArray();
  const have = new Set(glossary.map((g) => g.slug as string));

  const physics = await db.collection("resources2datas").findOne({ slug: "physics" });
  const history = await db.collection("resources2datas").findOne({ slug: "history" });
  const physicsDecks = await db.collection("flashcarddecks").countDocuments({ subject: "physics", live: { $ne: null } });

  /* The two synthetic students, and anyone else. */
  const oid = (id: string) => new mongoose.Types.ObjectId(id);
  const accounts = await Promise.all(
    ACCOUNTS.map(async (account) => {
      const userId = oid(account.id);
      const others = ACCOUNTS.filter((a) => a.key !== account.key).map((a) => new RegExp(`^rehearsal-${a.key}-`));
      return {
        key: account.key,
        found: !!(await db.collection("userdatas").findOne({ _id: userId })),
        open: await db.collection("practicefollowups").countDocuments({ userId, course: COURSE, open: true }),
        cleared: await db.collection("practicefollowups").countDocuments({ userId, course: COURSE, open: false }),
        expect: account.expect,
        foreignRows: await db.collection("practiceattempts").countDocuments({ userId, submission: { $in: others } }),
      };
    }),
  );
  const people = (await db.collection("userdatas").find({}).project({ email: 1, roles: 1 }).toArray()) as unknown as { email: string; roles?: string[] }[];
  const { DEFAULT_ACCESS_MAP } = await import("@/lib/admin-access/resolve");
  const can = (section: "courses" | "course-review") =>
    people.filter((p) => (p.roles ?? []).some((role) => (DEFAULT_ACCESS_MAP[section] as readonly string[]).includes(role))).length;

  /* The indexes that stop a row being saved twice, as each model declares them. */
  const indexes = await Promise.all(
    declared.map(async (model) => {
      const actual = await model.collection.indexes().catch(() => []);
      const missing = model.schema
        .indexes()
        .filter(([fields, options]) => options?.unique && !actual.some((i) => i.unique && sameKey(i.key, fields as Record<string, unknown>)))
        .map(([fields]) => Object.keys(fields).join("+"));
      return { collection: model.collection.name, missing };
    }),
  );

  /* Public records, compared field by field with this version of the code. */
  const expected: [string, string, Record<string, unknown>][] = [
    ...TOPICS.map((t): [string, string, Record<string, unknown>] => ["topics", `topic:${t.topicId}`, { title: t.title, slug: t.slug, chapterSlug: t.chapterSlug, detailedNotesMarkdown: t.detailedNotesMarkdown, published: true }]),
    ...GLOSSARY.map((g): [string, string, Record<string, unknown>] => ["glossaries", `glossary:${g.slug}`, { term: g.term, definition: g.definition }]),
    ...LIBRARY.map((l): [string, string, Record<string, unknown>] => ["resources2datas", `library:${l.slug}`, { subject: l.subject, slug: l.slug }]),
    ...DECKS.map((d): [string, string, Record<string, unknown>] => ["flashcarddecks", `deck:${d.subject}/${d.slug}`, { slug: d.slug, cardCount: d.cardCount }]),
  ];
  const differing: string[] = [];
  for (const [collection, label, fields] of expected) {
    const doc = await db.collection(collection).findOne({ _id: oid(fixtureId(label)) });
    if (!doc || Object.entries(fields).some(([key, value]) => doc[key] !== value)) differing.push(label);
  }

  return {
    database: target.db,
    analytics,
    analyticsWorstCase,
    // The site uses Redis unless told not to (lib/redis.ts).
    redisEnabled: (env as Record<string, string | undefined>).REDIS_ENABLED !== "false",
    pilot: { examYear2027: pilotFor(2027), examYear2028: pilotFor(2028), years: entry.edition.years },
    route: {
      expected: route ? `${route.level}/${route.chapterSlug}/${route.slug}` : null,
      found: !!route && !!legacyTopicFor(entry, route, published),
    },
    lessons: sortBySyllabusId(published, (row) => row.topicId).map((row) => row.topicId),
    lesson: lessonRevision && plan
      ? {
          planned: plan.sections.map((s) => s.id),
          served: lessonRevision.sections.map((s) => ({ id: s.id, revision: s.revision ?? 1, approved: !!s.review && isApproved(s.review) })),
        }
      : null,
    questions: bank
      ? {
          current: current.length,
          approved: current.filter((q) => isApproved(q.review)).length,
          withdrawn: bank.questions.filter((q) => q.withdrawn).length,
          skills: bank.skills.length,
          skillsWithoutOrdinary: bank.skills.filter((s) => !current.some((q) => q.skill === s.id && !reserveIds.has(q.id))).map((s) => s.id),
          skillsWithoutReserve: bank.skills.filter((s) => !current.some((q) => q.id === bank.reserves[s.id])).map((s) => s.id),
          lessonChecksMissing: checks.filter((id) => !current.some((q) => q.id === id)),
          numeric: current.filter((q) => q.format === "number").length,
          oldMarking: current.flatMap((q) => (q.format === "number" && !q.answer.marking ? [q.id] : [])),
          smaller: Object.keys(bank.smaller ?? {}).length,
          smallerDrafts: Object.entries(bank.smaller ?? {}).flatMap(([skill, step]) => (isApproved(step.review) ? [] : [skill])),
        }
      : null,
    points: {
      ...readiness.totals,
      openReports: readiness.openReports,
      blocked: pointList.filter((p) => !p.pilotReady).map((p) => `${p.id} (${p.blockers.join(" ") || "nothing recorded"})`),
      notWritten: pointList
        .filter((p) => !p.written)
        .map((p) => `${p.id} (${p.parts.filter((part) => part.key !== "cards" && part.state === "missing").map((part) => `${PART_NAMES[part.key]}: missing`).join(", ")})`),
      countedTwice: pointList.flatMap((p) => p.parts.filter((part) => part.state === "repeated").map((part) => `${p.id} (${part.why ?? part.key})`)),
    },
    reports: { open: readiness.openReports, closed: closedReports },
    olderRevisions: { answers: olderAnswers.length, questions: [...new Set(olderAnswers.map((a) => a.question))].sort() },
    overrides: stored.map((item) => ({
      id: String(item._id),
      live: liveRevision(item as never),
      latest: latestRevision(item as never),
      hidden: hiddenUpTo(item as never) > 0,
    })),
    glossary: { needed, missing: needed.filter((slug) => !have.has(slug)) },
    library: {
      physicsPapers: (physics?.pastPapers ?? []).length,
      physicsSyllabus: (physics?.syllabus ?? []).some((s: { title?: string }) => /\b9702\b/.test(s.title ?? "")),
      history: !!history,
    },
    decks: { physicsLive: physicsDecks, mappedToLesson: entry.associations.outlineSnapshots.length },
    accounts,
    otherAccounts: people.filter((p) => !isSyntheticEmail(p.email)).length,
    staff: { writers: can("courses"), reviewers: can("course-review") },
    indexes,
    fixture: { version: FIXTURE_VERSION, differing },
  };
}

/* ----------------------------- A running site ----------------------------- */

async function get(url: string, init?: RequestInit) {
  const res = await fetch(url, { redirect: "manual", ...init, signal: AbortSignal.timeout(120_000) });
  return { status: res.status, location: res.headers.get("location"), text: await res.text() };
}

/** What a running site shows, compared with what the database says it should. */
export async function siteChecks(url: string, facts: Facts, expectOff: boolean): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  const need = (id: string, title: string, ok: boolean, good: string, bad: string) =>
    out.push({ id, title, status: ok ? "pass" : "fail", detail: ok ? good : bad });
  const lesson = await get(url + LESSON_PATH);
  const view = await get(`${url}/api/practice/rehearsal`);
  const reader = /id="motion-graphs"/.test(lesson.text);
  const placeholder = /Rehearsal placeholder/.test(lesson.text);

  if (expectOff) {
    const practice = await get(`${url}/practice`);
    const set = await get(`${url}/api/practice/set`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: url },
      body: JSON.stringify({ course: COURSE, topics: [PILOT_TOPIC], count: 5, seen: [] }),
    });
    need("off-lesson", "Switched off: the lesson is the ordinary page", lesson.status === 200 && placeholder && !reader, "The older notes show, and none of the draft lesson.", `Status ${lesson.status}. ${reader ? "The draft lesson is still served." : "The older notes are missing."}`);
    need("off-practice", "Switched off: no pilot practice", practice.status >= 300 && practice.status < 400 && /\/mcq-practice/.test(practice.location ?? "") && set.status === 404, "/practice leads to the older practice page and no question is served.", `/practice answered ${practice.status} and the question route ${set.status}.`);
    need("off-view", "Switched off: nothing about the rehearsal is shown", view.status === 404, "The rehearsal route is a 404.", `The rehearsal route answered ${view.status}.`);
    return out;
  }

  let server: ServerView | null = null;
  try {
    server = view.status === 200 ? (JSON.parse(view.text) as ServerView) : null;
  } catch {
    server = null;
  }
  if (!server) {
    need("site", "The site is running the rehearsal", false, "", `${url}/api/practice/rehearsal answered ${view.status}. Start it with pnpm pilot:dev, which sets the pilot switch.`);
    return out;
  }
  need("site-database", "The site uses this database", server.database === facts.database, `${server.database}.`, `The site is using ${server.database}, not ${facts.database}. Stop it and start it with pnpm pilot:dev.`);
  const guestOnly = server.reports === "off" && server.accountsClosed === true;
  out.push({
    id: "site-session",
    title: "The site is guest-only and stores no report",
    status: guestOnly ? "pass" : "warn",
    detail: guestOnly
      ? "“Report an issue” stores nothing and the sign-in pages are closed."
      : `${server.reports === "off" ? "“Report an issue” stores nothing." : server.reports === "receipts" ? "“Report an issue” is storing what people type (--reports), with a receipt kept in each sender’s browser." : "“Report an issue” is storing what people type, with no receipt. Start the site with pnpm pilot:dev."} ${server.accountsClosed === true ? "Sign-in is closed." : "Sign-in is open (--accounts): for staff’s own test accounts only."} A session with participants runs with neither, unless the owner decided otherwise.`,
  });
  need("site-analytics", "The site reports nothing", !server.analytics.live && !server.redis, `Off (${server.analytics.reason}), and no shared cache.`, `Reporting live: ${server.analytics.live}. Shared cache: ${server.redis}.`);
  const mine = facts.lesson?.served.map((s) => `${s.id}@${s.revision}`).join() ?? "";
  const theirs = server.sections.map((s) => `${s.id}@${s.revision}`).join();
  need(
    "site-versions",
    "The site serves the versions the database names",
    mine === theirs && server.questions === facts.questions?.current && server.years === facts.pilot.years,
    `${server.sections.length} sections and ${server.questions} questions, for ${server.years}.`,
    `The site has ${theirs || "no sections"} and ${server.questions} questions. The database says ${mine || "none"} and ${facts.questions?.current ?? 0}.`,
  );

  const course = await get(url + COURSE_PATH);
  need("site-course", "The course page lists 2.1", course.status === 200 && course.text.includes(`href="${LESSON_PATH}`), "It links to the lesson.", `Status ${course.status}, and no link to the lesson. If the fixture was seeded after the site started, the site is showing what it remembered: restart it with pnpm pilot:dev.`);
  need("site-lesson", "The lesson opens as the reviewed reader", lesson.status === 200 && reader && !placeholder, "With its sections, and none of the older placeholder text.", `Status ${lesson.status}. ${placeholder ? "The older placeholder is showing instead." : "The Motion graphs section is missing."}`);
  const page = await get(`${url}${LESSON_PATH}/area-and-direction`);
  need("site-page", "One page of the lesson opens", page.status === 200 && /id="area-with-signs"/.test(page.text), "With its own notes.", `Status ${page.status}. ${page.status === 200 ? "The page's notes are missing." : "Its address doesn't open."}`);
  const quick = await get(`${url}${LESSON_PATH}?view=quick`);
  need("site-quick", "The topic's revision notes open", quick.status === 200 && /id="motion-graphs"/.test(quick.text), "With the same sections.", `Status ${quick.status}.`);
  const home = await get(`${url}/`);
  need("site-search", "Search knows the lesson's sections", home.text.includes("equations-of-motion#motion-graphs"), "Home's search list has Motion graphs.", "Home's search list has no Motion graphs section. Search would miss the lesson.");

  const set = await get(`${url}/api/practice/set`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: url },
    body: JSON.stringify({ course: COURSE, topics: [PILOT_TOPIC], count: 5, seen: [] }),
  });
  let items: unknown[] = [];
  try {
    items = (JSON.parse(set.text) as { items?: unknown[] }).items ?? [];
  } catch {
    /* Reported below. */
  }
  const leaks = /"(answer|right|solution|slips|tolerance)"\s*:/.test(set.text);
  need("site-practice", "Practice gives five questions and no answers", set.status === 200 && items.length === 5 && !leaks, "Five questions, without their answers or marking.", `Status ${set.status}, ${items.length} questions${leaks ? ", and the reply includes answers" : ""}.`);

  const wrongYear = await get(`${url}${LESSON_PATH}?syllabus=2028-2030`);
  need("site-wrong-year", "Another exam year shows no draft", !/id="motion-graphs"/.test(wrongYear.text) && /have those exam years/.test(wrongYear.text), "2028–2030 says the site doesn't have those years, and shows none of the lesson.", `Status ${wrongYear.status}. ${/id="motion-graphs"/.test(wrongYear.text) ? "The 2025–2027 draft is shown for 2028–2030." : "The page doesn't say the years are missing."}`);
  return out;
}

export async function runPreflight(
  target: RehearsalTarget,
  { url, expectOff, manifest = null }: { url: string | null; expectOff: boolean; /** The text of a version list written earlier by `pnpm pilot:manifest`. */ manifest?: string | null },
): Promise<CheckResult[]> {
  const facts = await collectFacts(target);
  // With the switch meant to be off, only the site's own behaviour is in question.
  const offline = expectOff ? [] : evaluate(facts);
  const versions = manifest === null || expectOff ? [] : [compareManifest(manifest, await (await import("./manifest")).buildManifest(target))];
  return [...offline, ...versions, ...(url ? await siteChecks(url, facts, expectOff) : [])];
}

/** Whether what is served now is exactly what an earlier version list named. Pure. */
export function compareManifest(text: string, now: Manifest): CheckResult {
  const title = "The same versions as the version list";
  let then: Partial<Manifest> | null = null;
  try {
    // A list saved from the command's output may have the package manager's own lines around it.
    then = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as Partial<Manifest>;
  } catch {
    then = null;
  }
  if (!then || typeof then.digest !== "string" || !Array.isArray(then.items)) {
    return { id: "manifest", title, status: "fail", detail: "That file isn’t a version list written by pnpm pilot:manifest." };
  }
  if (then.digest === now.digest) {
    return { id: "manifest", title, status: "pass", detail: `${now.items.length} sections and questions, digest ${now.digest}. The same text and marking as the list. This compares versions. It approves nothing.` };
  }
  const before = new Map(then.items.map((i) => [i.id, i]));
  const changed = now.items.filter((i) => before.get(i.id)?.hash !== i.hash || before.get(i.id)?.revision !== i.revision).map((i) => i.id.split(":").at(-1)!);
  const gone = then.items.filter((i) => !now.items.some((n) => n.id === i.id)).map((i) => i.id.split(":").at(-1)!);
  return {
    id: "manifest",
    title,
    status: "fail",
    detail: `What is served has changed since the list was written (digest ${now.digest}, the list says ${then.digest}). Changed or new: ${changed.join(", ") || "none"}. No longer served: ${gone.join(", ") || "none"}. Anything a reviewer signed for the listed versions does not cover these.`,
  };
}

const MARK = { pass: "PASS", fail: "FAIL", warn: "NOTE" } as const;

/** Prints the results. True when nothing failed. */
export function printPreflight(results: readonly CheckResult[]): boolean {
  for (const r of results) console.log(`${MARK[r.status]}  ${r.title}\n      ${r.detail}`);
  const failed = results.filter((r) => r.status === "fail").length;
  const notes = results.filter((r) => r.status === "warn").length;
  console.log(`\n${failed ? `${failed} failed` : "Nothing failed"}, ${results.length - failed - notes} passed, ${notes} to read.`);
  return passed(results);
}
