// Syllabus outlines: the agent copies one from the official document, a person
// compares it with the source and approves it, and then cards can be written
// for its points. The server never downloads the document itself.

import connectDB from "@/lib/mongodb";
import { FLASHCARD_BOARDS, FLASHCARD_LEVELS } from "@/lib/validation/flashcards";
import FlashcardOutline, { type OutlineStatus } from "@/models/flashcardOutline";
import mongoose from "mongoose";
import { z } from "zod";
import { FlashcardError } from "../errors";
import { listSubjects, type DeckActor } from "../service";
import { requireSubject } from "./subjects";

const MAX_TOPICS = 60;
const MAX_POINTS = 1500;
/** Above this, get_outline leaves out the points unless one topic is asked for. */
const MAX_RESULT_CHARS = 60_000;

const BOARD_SITES: Record<(typeof FLASHCARD_BOARDS)[number], readonly string[]> = {
  CAIE: ["cambridgeinternational.org"],
  Edexcel: ["pearson.com"],
  AQA: ["aqa.org.uk"],
  OCR: ["ocr.org.uk"],
  "WJEC/Eduqas": ["wjec.co.uk", "eduqas.co.uk"],
};

/* ---------------------------------- Input --------------------------------- */

const id = z.string().trim().min(1).max(40);

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9 /.-]{0,19}$/, "Use the syllabus code as the board writes it, such as 9702")
  .describe("The board's syllabus code, such as 9702.");

export const outlineFields = {
  subject: z.string().trim().min(1).max(200).describe("Subject slug from list_subjects."),
  board: z.enum(FLASHCARD_BOARDS),
  level: z.enum(FLASHCARD_LEVELS).describe("One outline per level. A2 has only what AS doesn't."),
  code,
};

export const outlineInput = {
  ...outlineFields,
  years: z
    .string()
    .trim()
    .max(40)
    .regex(/\d{4}/, "Give the exam years the syllabus covers, such as 2025-2027")
    .describe("Exam years the syllabus covers, such as 2025-2027."),
  sourceUrl: z
    .string()
    .trim()
    .max(500)
    .describe("https link to the official syllabus on the board's own site."),
  topics: z
    .array(
      z.object({
        id: id.describe("The syllabus's own topic number."),
        title: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .describe("The syllabus's topic title. Becomes the deck's topic."),
        points: z
          .array(
            z.object({
              id: id.describe("The syllabus's own number for the point, such as 7.1.2."),
              text: z.string().trim().min(1).max(1000).describe("The syllabus's wording, unchanged."),
              group: z.string().trim().max(200).default("").describe("Subheading it's under, if any."),
            }),
          )
          .min(1, "Every topic needs at least one point"),
      }),
    )
    .min(1)
    .max(MAX_TOPICS),
};
export type OutlineInput = z.infer<z.ZodObject<typeof outlineInput>>;

const refuse = (message: string) => new FlashcardError(400, message);

function firstRepeat(ids: string[]): string | undefined {
  const seen = new Set<string>();
  return ids.find((value) => seen.size === seen.add(value).size);
}

function assertOfficialSource(board: OutlineInput["board"], sourceUrl: string) {
  const sites = BOARD_SITES[board];
  const url = URL.parse(sourceUrl);
  const ok =
    url?.protocol === "https:" &&
    !url.username &&
    !url.password &&
    !url.port &&
    sites.some((site) => url.hostname === site || url.hostname.endsWith(`.${site}`));
  if (!ok) throw refuse(`sourceUrl must be an https link on ${board}'s own site: ${sites.join(" or ")}.`);
}

/* ---------------------------------- Types --------------------------------- */

export type OutlineTopic = {
  id: string;
  title: string;
  points: { id: string; text: string; group: string }[];
};

export type OutlineDoc = Omit<OutlineInput, "topics"> & {
  _id: mongoose.Types.ObjectId;
  topics: OutlineTopic[];
  status: OutlineStatus;
  note: string;
  revision: number;
  reviewedBy: { userId: string; name: string } | null;
  reviewedAt: Date | null;
  updatedAt: Date;
};

const isDuplicateKey = (error: unknown) => (error as { code?: number } | null)?.code === 11000;

/* ---------------------------------- Agent --------------------------------- */

export async function submitOutline(runId: string, input: OutlineInput) {
  await requireSubject(input.subject);
  assertOfficialSource(input.board, input.sourceUrl);

  const topicId = firstRepeat(input.topics.map((topic) => topic.id));
  if (topicId) throw refuse(`Two topics have the id ${topicId}. Every topic id must be different.`);
  const pointIds = input.topics.flatMap((topic) => topic.points.map((point) => point.id));
  const pointId = firstRepeat(pointIds);
  if (pointId) throw refuse(`Two points have the id ${pointId}. Every point id must be different.`);
  if (pointIds.length > MAX_POINTS) {
    throw refuse(`An outline can have ${MAX_POINTS} points at most. This one has ${pointIds.length}.`);
  }

  const { subject, board, level, code, ...content } = input;
  const key = { subject, board, level, code };
  // With an approved outline the filter misses, so the insert hits the unique
  // index. So can two first submissions at once, which a second try settles.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const doc = await FlashcardOutline.findOneAndUpdate(
        { ...key, status: { $ne: "approved" } },
        {
          $set: {
            ...content,
            status: "pending",
            note: "",
            runId,
            reviewedBy: null,
            reviewedAt: null,
          },
          $inc: { revision: 1 },
        },
        { upsert: true, returnDocument: "after", runValidators: true },
      ).lean<OutlineDoc>();
      return {
        outlineId: String(doc!._id),
        status: "pending",
        topics: input.topics.length,
        points: pointIds.length,
      };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }
  throw new FlashcardError(
    409,
    "This syllabus already has an approved outline, which can't be replaced. Use get_outline to read it.",
  );
}

export async function findOutline(outlineId: string): Promise<OutlineDoc> {
  await connectDB();
  const doc = mongoose.Types.ObjectId.isValid(outlineId)
    ? await FlashcardOutline.findById(outlineId).lean<OutlineDoc | null>()
    : null;
  if (!doc) throw new FlashcardError(404, "That outline doesn't exist. Find it with get_outline.");
  return doc;
}

/** The outline for a syllabus, if there is one. */
export async function findOutlineFor(
  { subject, board, level, code }: Pick<OutlineDoc, "subject" | "board" | "level" | "code">,
): Promise<OutlineDoc | null> {
  await connectDB();
  return FlashcardOutline.findOne({ subject, board, level, code }).lean<OutlineDoc | null>();
}

export async function requireApprovedOutline(outlineId: string): Promise<OutlineDoc> {
  const outline = await findOutline(outlineId);
  if (outline.status === "approved") return outline;
  throw new FlashcardError(
    409,
    outline.status === "pending"
      ? "This outline is waiting for a person to approve it at /admin/flashcards/duet. Cards can't be written until then."
      : `This outline was sent back: "${outline.note}". Fix it and submit it again before writing cards.`,
  );
}

const countPoints = (topics: OutlineTopic[]) =>
  topics.reduce((total, topic) => total + topic.points.length, 0);

const header = (doc: OutlineDoc) => ({
  outlineId: String(doc._id),
  subject: doc.subject,
  board: doc.board,
  level: doc.level,
  code: doc.code,
  years: doc.years,
  sourceUrl: doc.sourceUrl,
  status: doc.status,
  note: doc.note,
});

export type OutlineQuery = {
  outlineId?: string;
  topicId?: string;
  subject?: string;
  board?: string;
  level?: string;
  code?: string;
};

/** One outline in full, or a list to choose from when several match. */
export async function getOutlineForAgent({ outlineId, topicId, ...filters }: OutlineQuery) {
  let doc: OutlineDoc;
  if (outlineId) doc = await findOutline(outlineId);
  else {
    if (!filters.subject) throw refuse("Send an outlineId, or at least a subject.");
    await requireSubject(filters.subject);
    const wanted = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    const docs = await FlashcardOutline.find(wanted).sort({ updatedAt: -1 }).lean<OutlineDoc[]>();
    if (docs.length === 0) {
      throw new FlashcardError(404, "There's no outline for that yet. Submit one with submit_outline.");
    }
    if (docs.length > 1) return { outlines: docs.map(header) };
    doc = docs[0];
  }

  const topics = topicId ? doc.topics.filter((topic) => topic.id === topicId) : doc.topics;
  if (!topics.length) throw refuse(`This outline has no topic with the id ${topicId}.`);
  if (topicId || JSON.stringify(topics).length <= MAX_RESULT_CHARS) return { ...header(doc), topics };
  return {
    ...header(doc),
    topics: topics.map(({ id, title, points }) => ({ id, title, pointCount: points.length })),
    more: "Too long to show at once. Ask again with a topicId to see that topic's points.",
  };
}

export async function countOutlinesWaiting(): Promise<number> {
  await connectDB();
  return FlashcardOutline.countDocuments({ status: "pending" });
}

/* --------------------------------- Review --------------------------------- */

export type OutlineRow = {
  id: string;
  subjectName: string;
  board: string;
  level: string;
  code: string;
  years: string;
  sourceUrl: string;
  status: OutlineStatus;
  note: string;
  revision: number;
  reviewedBy: string;
  topicCount: number;
  pointCount: number;
  /** Left out of the ones that are closed, which keeps the page light. */
  topics: OutlineTopic[] | null;
};

const STATUS_ORDER: Record<OutlineStatus, number> = { pending: 0, changes_requested: 1, approved: 2 };

/** Every outline, waiting ones first. Waiting ones and `openId` have their topics. */
export async function listOutlines(openId?: string): Promise<OutlineRow[]> {
  const names = new Map((await listSubjects()).map(({ slug, name }) => [slug, name]));
  const docs = await FlashcardOutline.find().sort({ updatedAt: -1 }).lean<OutlineDoc[]>();
  return docs
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
    .map((doc) => {
      const id = String(doc._id);
      return {
        id,
        subjectName: names.get(doc.subject) ?? doc.subject,
        board: doc.board,
        level: doc.level,
        code: doc.code,
        years: doc.years,
        sourceUrl: doc.sourceUrl,
        status: doc.status,
        note: doc.note,
        revision: doc.revision,
        reviewedBy: doc.reviewedBy?.name ?? "",
        topicCount: doc.topics.length,
        pointCount: countPoints(doc.topics),
        topics: doc.status === "pending" || id === openId ? doc.topics : null,
      };
    });
}

export const outlineReviewSchema = z
  .object({
    action: z.enum(["approve", "send_back"]),
    /** The one on screen, so nobody approves a version they didn't see. */
    revision: z.number().int().min(1),
    note: z.string().trim().max(3000).default(""),
  })
  .refine(({ action, note }) => action === "approve" || note, {
    message: "Add a note so Duet knows what to fix",
    path: ["note"],
  });

export async function reviewOutline(
  id: string,
  { action, revision, note }: z.infer<typeof outlineReviewSchema>,
  actor: DeckActor,
): Promise<{ status: OutlineStatus }> {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new FlashcardError(404, "Outline not found");
  await connectDB();
  const status: OutlineStatus = action === "approve" ? "approved" : "changes_requested";
  const result = await FlashcardOutline.updateOne(
    { _id: id, status: "pending", revision },
    {
      $set: {
        status,
        note: action === "approve" ? "" : note,
        reviewedBy: { userId: actor.userId, name: actor.name },
        reviewedAt: new Date(),
      },
    },
  );
  if (result.matchedCount === 0) {
    throw new FlashcardError(409, "This outline changed since you opened it. Reload the page.", "stale");
  }
  return { status };
}
