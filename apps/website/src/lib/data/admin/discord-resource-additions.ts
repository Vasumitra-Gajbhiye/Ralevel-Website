import connectDB from "@/lib/mongodb";
import {
  buildResourceItem,
  describeItem,
  findByLink,
  itemMatcher,
  ITEM_KEYS,
  sectionsWithLink,
  withItem,
  withoutItem,
  type ResourceItem,
} from "@/lib/resource-cms/additions";
import { extractCMSSections, getSectionLabel } from "@/lib/resource-cms/diff";
import DiscordResourceAddition from "@/models/discordResourceAddition";
import resources2Data from "@/models/resources2Data";
import UserData from "@/models/userData";
import type { ResourceChangePerson } from "@/types/resourceChangeRequests";
import type { EditableSection, ResourceCMSSections, ResourceDraft } from "@/types/resources2";
import { isValidObjectId } from "mongoose";
import { getResourceCMSDocSnapshot, isDraftEmpty, serializeDraft } from "./resource-cms";
import { changeLiveBesideRequest, logDirectPublish } from "./resource-change-requests";
import { recordPublishRevision } from "./resource-cms-revisions";

const PREVIEW_TTL_MS = 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;

export type DiscordActor = { id: string; username: string };

type Addition = {
  _id: unknown;
  slug: string;
  subject: string;
  section: EditableSection;
  item: ResourceItem;
  keepInDraft: boolean;
};

/** An expected failure with a message safe to show in Discord. */
export class AdditionError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AdditionError";
  }
}

export async function listResourceSubjects(): Promise<{ slug: string; subject: string }[]> {
  await connectDB();
  return resources2Data
    .find({}, { _id: 0, slug: 1, subject: 1 })
    .sort({ subject: 1 })
    .lean<{ slug: string; subject: string }[]>();
}

/** The website account linked to this Discord user, or a stand-in for the records. */
async function resolveActor(actor: DiscordActor): Promise<ResourceChangePerson> {
  const user = await UserData.findOne({ discordUserId: actor.id })
    .select("email name nickname")
    .lean<{ _id: unknown; email: string; name?: string; nickname?: string } | null>();
  if (user) {
    return { userId: String(user._id), email: user.email, name: user.name || user.nickname || null };
  }
  return {
    userId: `discord:${actor.id}`,
    email: `@${actor.username} (Discord)`,
    name: `@${actor.username}`,
  };
}

const titleOf = ({ section, item }: Addition) => String(item[ITEM_KEYS[section].title]);

function assertNotListed(live: unknown, section: EditableSection, item: ResourceItem) {
  const existing = findByLink(live, section, item);
  if (existing) {
    throw new AdditionError(
      409,
      `That link is already under ${getSectionLabel(section)} as "${existing[ITEM_KEYS[section].title]}".`,
    );
  }
}

/** Checks what was typed and keeps it until the person presses Publish. */
export async function prepareAddition(params: {
  slug: string;
  section: EditableSection;
  values: Record<string, string>;
  actor: DiscordActor;
}) {
  const { slug, section } = params;
  let item: ResourceItem;
  try {
    item = buildResourceItem(section, params.values);
  } catch (error) {
    throw new AdditionError(400, `${(error as Error).message}.`);
  }

  const doc = await getResourceCMSDocSnapshot(slug);
  if (!doc) throw new AdditionError(404, "That subject doesn't exist.");
  assertNotListed(doc[section], section, item);

  const created = await DiscordResourceAddition.create({
    slug,
    subject: doc.subject,
    section,
    item,
    discordUserId: params.actor.id,
    discordUsername: params.actor.username,
    expiresAt: new Date(Date.now() + PREVIEW_TTL_MS),
  });

  return {
    id: String(created._id),
    subject: doc.subject,
    sectionLabel: getSectionLabel(section),
    fields: describeItem(item),
    alsoIn: sectionsWithLink(extractCMSSections(doc), section, item).map(
      (match) => `${getSectionLabel(match.section)}: ${match.title}`,
    ),
  };
}

/** Moves the record on one step, so a double press can't run it twice. */
async function claim(
  id: string,
  actor: DiscordActor,
  from: "pending" | "published",
  to: "publishing" | "undoing",
): Promise<Addition> {
  await connectDB();
  if (!isValidObjectId(id)) throw new AdditionError(404, "That resource wasn't found.");
  const claimed = await DiscordResourceAddition.findOneAndUpdate(
    {
      _id: id,
      discordUserId: actor.id,
      status: from,
      ...(from === "pending" ? { expiresAt: { $gt: new Date() } } : {}),
    },
    { $set: { status: to } },
    { new: true },
  ).lean<Addition | null>();
  if (!claimed) {
    throw new AdditionError(
      409,
      from === "pending"
        ? "This preview has expired or was already published. Run /add-resource again."
        : "This was already undone.",
    );
  }
  return claimed;
}

const setStatus = (addition: Addition, update: Record<string, unknown>) =>
  DiscordResourceAddition.updateOne({ _id: addition._id }, update);

/**
 * A draft that's missing a section shows the live one instead, so it must not
 * be given a section holding only the new item.
 */
function draftFollowsLive(draft: ResourceDraft | undefined, section: EditableSection) {
  if (!draft || isDraftEmpty(serializeDraft(draft))) return true;
  const fallsBack = section === "books" || section === "youtubeChannel" || section === "youtubePlaylist";
  return fallsBack && !Array.isArray(draft[section]);
}

/** Adds the item to the live page and the working draft in one write. */
async function pushItem({ slug, section, item }: Addition) {
  const { link } = ITEM_KEYS[section];
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const doc = await getResourceCMSDocSnapshot(slug);
    if (!doc) throw new AdditionError(404, "That subject doesn't exist any more.");
    assertNotListed(doc[section], section, item);

    const keepInDraft =
      !draftFollowsLive(doc.draft, section) && !!findByLink(doc.draft?.[section], section, item);
    const addToDraft = !keepInDraft && !draftFollowsLive(doc.draft, section);

    const before = await resources2Data
      .findOneAndUpdate(
        {
          slug,
          [`${section}.${link}`]: { $ne: item[link] },
          // Someone saved the draft since we looked: look again.
          "draft.updatedAt": doc.draft?.updatedAt ?? null,
        },
        { $push: { [section]: item, ...(addToDraft ? { [`draft.${section}`]: item } : {}) } },
        { new: false },
      )
      .lean<Partial<ResourceCMSSections> | null>();
    if (before) return { liveBefore: extractCMSSections(before), keepInDraft };
  }
  throw new AdditionError(409, "Someone else is editing this subject right now. Try again in a moment.");
}

async function pullItem({ slug, section, item, keepInDraft }: Addition) {
  const matcher = itemMatcher(section, item);
  const before = await resources2Data
    .findOneAndUpdate(
      { slug, [section]: { $elemMatch: matcher } },
      { $pull: { [section]: matcher, ...(keepInDraft ? {} : { [`draft.${section}`]: matcher }) } },
      { new: false },
    )
    .lean<Partial<ResourceCMSSections> | null>();
  if (!before) {
    throw new AdditionError(
      409,
      "This resource has been edited or removed since, so it can't be undone here. Use Admin → Resource CMS.",
    );
  }
  return { liveBefore: extractCMSSections(before) };
}

/** The page has already changed, so a failed log must not look like a failed change. */
async function record(params: {
  addition: Addition;
  actor: ResourceChangePerson;
  liveBefore: ResourceCMSSections;
  liveAfter: ResourceCMSSections;
  message: string;
}) {
  const { addition, actor, liveBefore, liveAfter, message } = params;
  const results = await Promise.allSettled([
    recordPublishRevision({
      slug: addition.slug,
      subject: addition.subject,
      actor: { userId: actor.userId, email: actor.email },
      liveBefore,
      liveAfter,
      message,
    }),
    logDirectPublish({ slug: addition.slug, actor, liveBefore, liveAfter }),
  ]);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[discord-resources] Failed to record a change:", result.reason);
    }
  }
}

const summary = (addition: Addition) => ({
  slug: addition.slug,
  subject: addition.subject,
  sectionLabel: getSectionLabel(addition.section),
  title: titleOf(addition),
});

export async function publishAddition(id: string, by: DiscordActor) {
  const addition = await claim(id, by, "pending", "publishing");
  const { slug, section, item } = addition;
  const label = `"${titleOf(addition)}"`;

  let actor: ResourceChangePerson;
  let result: Awaited<ReturnType<typeof pushItem>>;
  try {
    actor = await resolveActor(by);
    result = await changeLiveBesideRequest({
      slug,
      actor,
      note: `Added ${label} to ${getSectionLabel(section)} from Discord. It's already live, so this request now includes it.`,
      change: () => pushItem(addition),
      applyToBase: (sections) => withItem(sections, section, item),
      applyToProposed: (sections) => withItem(sections, section, item),
    });
  } catch (error) {
    await setStatus(addition, { $set: { status: "pending" } });
    throw error;
  }

  await setStatus(addition, {
    $set: { status: "published", keepInDraft: result.keepInDraft },
    $unset: { expiresAt: 1 },
  });
  await record({
    addition,
    actor,
    liveBefore: result.liveBefore,
    liveAfter: withItem(result.liveBefore, section, item),
    message: `Added from Discord by @${by.username}`,
  });
  return summary(addition);
}

export async function undoAddition(id: string, by: DiscordActor) {
  const addition = await claim(id, by, "published", "undoing");
  const { slug, section, item, keepInDraft } = addition;
  const label = `"${titleOf(addition)}"`;

  let actor: ResourceChangePerson;
  let result: Awaited<ReturnType<typeof pullItem>>;
  try {
    actor = await resolveActor(by);
    result = await changeLiveBesideRequest({
      slug,
      actor,
      note: `Removed ${label} from ${getSectionLabel(section)} again (undone from Discord).`,
      change: () => pullItem(addition),
      applyToBase: (sections) => withoutItem(sections, section, item),
      applyToProposed: (sections) =>
        keepInDraft ? sections : withoutItem(sections, section, item),
    });
  } catch (error) {
    await setStatus(addition, { $set: { status: "published" } });
    throw error;
  }

  await setStatus(addition, { $set: { status: "undone" } });
  await record({
    addition,
    actor,
    liveBefore: result.liveBefore,
    liveAfter: withoutItem(result.liveBefore, section, item),
    message: `Undone from Discord by @${by.username}`,
  });
  return summary(addition);
}
