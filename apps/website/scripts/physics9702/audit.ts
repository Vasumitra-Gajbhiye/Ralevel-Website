import { MongoClient } from "mongodb";
import { fixture } from "./fixtures";
import { inventory, type Input } from "./inventory";

async function readLocal(): Promise<Input> {
  // No env loading, user-supplied URI, topology discovery or Mongoose hooks.
  const client = new MongoClient("mongodb://127.0.0.1:27027/ralevel_dev", {
    directConnection: true, serverSelectionTimeoutMS: 3000,
  });
  try {
    const db = client.db();
    const physics = { subject: /^physics$/i, code: "9702" };
    const published = { ...physics, published: true };
    const legacy = { _id: 0, id: { $toString: "$_id" }, board: 1, level: 1, code: 1, chapterSlug: 1, topicId: 1 };
    return {
      topics: await db.collection("topics").find(published).project<Input["topics"][number]>({
        ...legacy, slug: 1, detailedNotesMarkdown: 1, quickRevisionMarkdown: 1,
      }).sort({ _id: 1 }).toArray(),
      questions: await db.collection("mcqs").find(published).project<Input["questions"][number]>({
        ...legacy, topicSlug: 1, stem: 1,
      }).sort({ _id: 1 }).toArray(),
      outlines: await db.collection("flashcardoutlines").find({ ...physics, status: "approved" })
        .project<Input["outlines"][number]>({
          _id: 0, id: { $toString: "$_id" }, board: 1, level: 1, code: 1, years: 1, revision: 1,
          reviewed: { $and: ["$reviewedAt", "$reviewedBy.userId"] },
          "topics.id": 1, "topics.points.id": 1,
        }).sort({ _id: 1 }).toArray(),
      decks: await db.collection("flashcarddecks").find({ subject: physics.subject, live: { $ne: null } })
        .project<Input["decks"][number]>({
          _id: 0, slug: 1, "live.board": 1, "live.level": 1, "live.topic": 1, "live.cardCount": 1,
        }).sort({ _id: 1 }).toArray(),
    };
  } finally {
    await client.close();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !["--fixture", "--local"].includes(args[0])) {
    console.error("Choose --fixture or --local");
    process.exitCode = 1;
    return;
  }
  const input = args[0] === "--fixture" ? fixture : await readLocal();
  console.log(JSON.stringify({ source: args[0], ...inventory(input) }, null, 2));
}

main().catch(() => {
  console.error("Unable to audit local curriculum. Check ralevel_dev on port 27027 and record shapes.");
  process.exitCode = 1;
});
