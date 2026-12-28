/**
 * Puts a Physics 9702 topic live: makes the two collections the course needs
 * and records the owner's approval of what is waiting. From the repository root:
 *
 *   pnpm pilot:release --db ralevel_pilot_x --as <email>             # a rehearsal, reads only
 *   pnpm pilot:release --db ralevel_pilot_x --as <email> --apply
 *   pnpm pilot:release --prod --env-file=<path> --as <email> [--apply]   # owner only
 *
 * Without --apply nothing is written. --prod asks for a typed confirmation.
 * It only adds: no existing record is changed or removed, and running it again
 * carries on where it stopped. Each approval goes through the same rules and
 * checks as the button in the staff pages, under the account given with --as,
 * which must have Course approval. To take the course down again, see
 * docs/plans/physics-9702-live.md.
 */
import path from "node:path";
import { PROD_ACCESS_ENV, PROD_DB } from "../../../../scripts/db/config";
import { confirmProd, readEnvFile } from "../../../../scripts/db/guard";
import { rehearsalUri } from "../../src/lib/physics9702/rehearsal/target";

const KEY = "cambridge/physics/9702/2025-2027";
const TOPIC = "2.1";
const EXPECTED = { section: 5, question: 51 };
const NOTE = "Approved for release by the owner, who read the lesson, and recorded by script. Every answer was worked out again separately. No Physics teacher has checked it.";

const has = (flag: string) => process.argv.includes(flag);
const value = (flag: string) => {
  const joined = process.argv.find((a) => a.startsWith(`${flag}=`));
  return joined ? joined.slice(flag.length + 1) : has(flag) ? process.argv[process.argv.indexOf(flag) + 1] : undefined;
};

async function chooseDatabase(apply: boolean): Promise<string> {
  if (!has("--prod")) {
    const db = value("--db");
    if (!db) throw new Error("Give --db ralevel_pilot_<label>, or --prod.");
    process.env.MONGODB_URI = rehearsalUri(db);
    return db;
  }
  const file = value("--env-file");
  const uri = readEnvFile(file ? path.resolve(file) : PROD_ACCESS_ENV, "PROD_MONGODB_URI");
  if (!uri) throw new Error("PROD_MONGODB_URI isn't set there. Only the owner has that file.");
  if (new URL(uri).pathname !== `/${PROD_DB}`) throw new Error(`PROD_MONGODB_URI must end in /${PROD_DB}.`);
  await confirmProd(apply ? "create two collections and approve Physics 9702 topic 2.1." : "read what Physics 9702 needs. Nothing is written.");
  process.env.MONGODB_URI = uri;
  return PROD_DB;
}

async function main() {
  const apply = has("--apply");
  const email = value("--as")?.trim().toLowerCase();
  if (!email) throw new Error("Say whose approval this is with --as <email>.");
  const db = await chooseDatabase(apply);

  // As the live site sees it, without its shared cache or its automatic indexes.
  (process.env as Record<string, string>).NODE_ENV = "production";
  process.env.REDIS_ENABLED = "false";
  delete process.env.PHYSICS_9702_PILOT;
  const { default: mongoose } = await import("mongoose");
  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);
  const { default: connectDB } = await import("@/lib/mongodb");
  await connectDB();
  if (mongoose.connection.name !== db) throw new Error(`Connected to ${mongoose.connection.name}, not ${db}. Nothing was read or written.`);

  try {
    const { models } = await import("../../src/lib/physics9702/rehearsal/seed");
    const { default: CourseItem } = await import("@/models/courseItem");
    const { default: CourseDraftJob } = await import("@/models/courseDraftJob");
    const { default: UserData } = await import("@/models/userData");
    const { canAccessSection } = await import("@/lib/admin-access/server");
    const { applySuperAdminRoles } = await import("@/lib/superAdmin");
    const staff = await import("@/lib/course/content/staff");
    const { listItems } = await import("@/lib/course/content/store");
    const { problems } = await import("@/lib/course/content/checks");
    const { latestRevision, liveRevision, revisionOf } = await import("@/lib/course/content/types");

    /* What is there now. */
    const names = new Set((await mongoose.connection.db!.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
    const needed = [...Object.values(await models()), CourseDraftJob];
    for (const model of new Set(needed)) {
      const name = model.collection.name;
      const found = names.has(name) ? await model.collection.indexes() : [];
      const missing = model.schema.indexes().filter(([keys]: [object, unknown]) => !found.some((i) => JSON.stringify(i.key) === JSON.stringify(keys)));
      console.log(`${names.has(name) ? "there  " : "MISSING"} ${name}${names.has(name) && missing.length ? `  indexes missing: ${missing.map(([k]: [object, unknown]) => Object.keys(k).join("+")).join(", ")}` : ""}`);
    }

    const entry = staff.staffCourse(KEY);
    if (!entry) throw new Error("The course is switched off in this version of the code.");
    const account = await UserData.findOne({ email }).select("name roles").lean<{ _id: unknown; name?: string; roles?: string[] } | null>();
    if (!account) throw new Error("There is no account with that email.");
    const roles = applySuperAdminRoles(email, (account.roles ?? []) as never);
    const actor = { userId: String(account._id), name: account.name || email, canReview: await canAccessSection(roles as never, "course-review"), origin: "person" as const };
    console.log(`\nApprover: ${actor.name}, ${actor.canReview ? "has" : "does NOT have"} Course approval.`);
    if (!actor.canReview) throw new Error("That account can't approve lessons.");

    /* What is waiting, and whether each would pass. */
    const items = (await listItems(KEY)).filter((i) => i.topicId === TOPIC && (i.kind === "section" || i.kind === "question"));
    const waiting = items.filter((i) => i.review?.status === "waiting");
    const glossary = await staff.glossarySlugs(entry, TOPIC);
    if (!glossary) throw new Error("The glossary couldn't be read.");
    const failing = waiting.flatMap((i) => {
      const found = problems(staff.checkBody(i.kind, i.ref, revisionOf(i, i.review!.revision)!.body, staff.checkContext(entry, items, TOPIC, i.ref, glossary)));
      return found.map((f) => `${i.kind} ${i.ref}: ${JSON.stringify(f)}`);
    });
    const count = (list: typeof items, kind: "section" | "question") => list.filter((i) => i.kind === kind).length;
    const live = items.filter((i) => liveRevision(i) === latestRevision(i));
    console.log(`Waiting: ${count(waiting, "section")} sections, ${count(waiting, "question")} questions. Already live: ${count(live, "section")} and ${count(live, "question")}.`);
    if (failing.length) throw new Error(`These would be refused:\n${failing.join("\n")}`);
    for (const kind of ["section", "question"] as const) {
      const total = count(waiting, kind) + count(live, kind);
      if (total !== EXPECTED[kind]) throw new Error(`Expected ${EXPECTED[kind]} ${kind}s, found ${total}. Nothing was written.`);
    }
    if (!apply) return console.log("\nEverything would pass. Nothing was written. Add --apply to do it.");

    /* Only adds. */
    for (const model of [CourseItem, CourseDraftJob]) {
      if (!names.has(model.collection.name)) await model.createCollection();
      await model.createIndexes();
    }
    for (const item of waiting) {
      const { kind, ref, version } = item;
      await staff.runAction(entry, actor, { action: "approve", course: KEY, kind, topicId: TOPIC, ref, version, revision: item.review!.revision, checked: true, note: NOTE });
    }

    /* Read back, as the site will. */
    const { freshCourse } = await import("@/lib/course/content/live");
    const after = await freshCourse(entry);
    const lesson = after.lessons.find((l) => l.topicId === TOPIC);
    const questions = after.banks.find((b) => b.topicId === TOPIC)?.questions ?? [];
    console.log(`\nDone. Students would get: ${lesson?.sections.map((s) => `${s.id} v${s.revision}`).join(", ")}; ${new Set(questions.map((q) => q.id)).size} questions; ${questions.filter((q) => q.review.status !== "approved").length} unapproved.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(`\nStopped: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
