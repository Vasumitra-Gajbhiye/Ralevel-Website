/**
 * Drops the unique `taskId_1` index left on the `tasks` collection by the old
 * Discord bot task system (`taskId: "tsk-001"`). /tasks shares that collection
 * but has no `taskId`, so every new task stores `taskId: null`, and after the
 * first one each insert fails with E11000 (a 500 on "Add task").
 *
 *   pnpm --filter @ralevel/website exec tsx scripts/dropLegacyTaskIdIndex.ts [--check] [--prod]
 *
 * --check only reports. --prod targets production after a typed confirmation.
 */
import { resolveScriptMongoUri } from "../../../scripts/db/guard";

const INDEX = "taskId_1";

async function run() {
  const check = process.argv.includes("--check");
  await resolveScriptMongoUri(); // local dev DB only, unless --prod
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(process.env.MONGODB_URI!);
  const tasks = mongoose.connection.db!.collection("tasks");

  const indexes = await tasks.indexes();
  const legacy = indexes.find((i) => i.name === INDEX);
  const legacyDocs = await tasks.countDocuments({ taskId: { $exists: true, $ne: null } });
  console.log(`indexes on tasks: ${indexes.map((i) => i.name).join(", ")}`);
  console.log(`docs with a legacy taskId: ${legacyDocs}`);

  if (!legacy) {
    console.log(`${INDEX} isn't there. Nothing to do.`);
  } else if (check) {
    console.log(`${INDEX} found (${JSON.stringify(legacy.key)}, unique: ${Boolean(legacy.unique)}). --check: not dropping.`);
  } else {
    await tasks.dropIndex(INDEX);
    console.log(`Dropped ${INDEX}. Documents are untouched.`);
  }
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error(error);
  process.exit(1);
});
