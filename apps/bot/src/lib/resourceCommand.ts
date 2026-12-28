import { getResourceCommandConfig, getSiteUrl } from "../config.js";
import {
  deferredEphemeralMessage,
  editOriginalInteractionResponse,
  ephemeralMessage,
  jsonResponse,
  type InteractionUser,
} from "./interactionResponses.js";
import {
  getResourceSubjects,
  prepareResource,
  publishResource,
  undoResource,
  WebsiteError,
} from "./websiteResources.js";

/**
 * /add-resource: pick a subject and a type, fill in a form, check the preview,
 * then publish to the subject's page on the website.
 */

export const RESOURCE_COMMAND = "add-resource";
const PREFIX = "resource";

const CALLBACK_UPDATE_MESSAGE = 7;
const CALLBACK_AUTOCOMPLETE = 8;
const CALLBACK_MODAL = 9;
const BLURPLE = 0x5865f2;
const GREEN = 0x57f287;
const GREY = 0x99aab5;
const MAX_CUSTOM_ID = 100;

export type ResourceInteraction = {
  type: number;
  application_id?: string;
  token?: string;
  guild_id?: string;
  data?: {
    name?: string;
    custom_id?: string;
    options?: { name: string; value: string | number; focused?: boolean }[];
    components?: { component?: { custom_id: string; value?: string; values?: string[] } }[];
  };
  member?: { user: InteractionUser; roles?: string[] };
};

type FormField = {
  key: string;
  label: string;
  hint?: string;
  optional?: boolean;
  maxLength?: number;
  long?: boolean;
  options?: readonly string[];
};

const BOARDS = ["CAIE", "Edexcel", "AQA", "OCR", "WJEC/Eduqas"] as const;
const title: FormField = { key: "title", label: "Title" };
const link = (key: string, label = "Link"): FormField => ({
  key,
  label,
  hint: "https://",
  maxLength: 1000,
});
const description: FormField = {
  key: "description",
  label: "Description",
  optional: true,
  maxLength: 200,
  long: true,
};

/**
 * What the form asks for, by the website's section names. Discord allows five
 * fields per form, so a worksheet's year range is left to the website. The
 * command's "type" choices are in register-discord-appeal-commands.ts.
 */
export const RESOURCE_FORMS: Record<string, { name: string; fields: FormField[] }> = {
  notes: {
    name: "notes",
    fields: [
      title,
      link("link"),
      { key: "source", label: "Source or credits", optional: true },
      { key: "tags", label: "Tags", hint: "Up to 4, separated by commas", optional: true },
    ],
  },
  worksheets: {
    name: "worksheet",
    fields: [
      title,
      link("link"),
      { key: "board", label: "Board", optional: true, options: BOARDS },
      { key: "topic", label: "Topic", optional: true },
      { key: "difficulty", label: "Difficulty", hint: "e.g. Easy, Medium, Hard", optional: true },
    ],
  },
  syllabus: {
    name: "syllabus",
    fields: [title, { key: "board", label: "Board", options: BOARDS }, link("link")],
  },
  tools: {
    name: "tool",
    fields: [{ key: "name", label: "Name" }, link("url"), description],
  },
  books: {
    name: "textbook",
    fields: [title, { key: "edition", label: "Edition", optional: true }, link("buy", "Buy link")],
  },
  youtubeChannel: {
    name: "YouTube channel",
    fields: [{ key: "channel", label: "Channel name" }, link("channelUrl"), description],
  },
  youtubePlaylist: {
    name: "playlist or video",
    fields: [
      title,
      link("playlistUrl"),
      { key: "type", label: "Playlist or video?", options: ["playlist", "video"] },
      description,
    ],
  },
};

const truncate = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1)}…`;

const reply = (content: string) => jsonResponse(ephemeralMessage(content));

const customId = (...parts: string[]) => [PREFIX, ...parts].join(":");

/** Whether this interaction belongs to /add-resource. */
export function isResourceInteraction(interaction: ResourceInteraction): boolean {
  const { name, custom_id } = interaction.data ?? {};
  return name === RESOURCE_COMMAND || !!custom_id?.startsWith(`${PREFIX}:`);
}

/** Roles come from Discord's signed request, so they're current and can't be forged. */
function allowedUser(interaction: ResourceInteraction): InteractionUser | null {
  const config = getResourceCommandConfig();
  const member = interaction.member;
  if (!config || !member || interaction.guild_id !== config.guildId) return null;
  return member.roles?.some((role) => config.roleIds.includes(role)) ? member.user : null;
}

const option = (interaction: ResourceInteraction, name: string) =>
  String(interaction.data?.options?.find((o) => o.name === name)?.value ?? "").trim();

async function autocompleteSubjects(interaction: ResourceInteraction): Promise<Response> {
  const typed = option(interaction, "subject").toLowerCase();
  const subjects = await getResourceSubjects().catch((err) => {
    console.error("[resources] Couldn't load subjects:", err);
    return [];
  });
  const starts = (s: { subject: string }) => (s.subject.toLowerCase().startsWith(typed) ? 0 : 1);
  const choices = subjects
    .filter((s) => s.subject.toLowerCase().includes(typed) || s.slug.includes(typed))
    .sort((a, b) => starts(a) - starts(b))
    .slice(0, 25)
    .map((s) => ({ name: truncate(s.subject, 100), value: s.slug }));
  return jsonResponse({ type: CALLBACK_AUTOCOMPLETE, data: { choices } });
}

function fieldComponent(field: FormField) {
  const base = { custom_id: field.key, required: !field.optional };
  return {
    type: 18,
    label: field.label,
    component: field.options
      ? { ...base, type: 3, options: field.options.map((value) => ({ label: value, value })) }
      : {
          ...base,
          type: 4,
          style: field.long ? 2 : 1,
          max_length: field.maxLength ?? 150,
          ...(field.hint ? { placeholder: field.hint } : {}),
        },
  };
}

async function openForm(interaction: ResourceInteraction): Promise<Response> {
  const section = option(interaction, "type");
  const form = RESOURCE_FORMS[section];
  if (!form) return reply("Pick a type from the list.");

  const typed = option(interaction, "subject").toLowerCase();
  let subjects;
  try {
    subjects = await getResourceSubjects();
  } catch (err) {
    console.error("[resources] Couldn't load subjects:", err);
    return reply("I couldn't reach the website. Try again in a moment.");
  }
  const subject = subjects.find(
    (s) => s.slug.toLowerCase() === typed || s.subject.toLowerCase() === typed,
  );
  if (!subject) return reply("I couldn't find that subject. Pick one from the list as you type.");

  const id = customId("form", section, subject.slug);
  if (id.length > MAX_CUSTOM_ID) return reply("Add resources for this subject on the website.");

  return jsonResponse({
    type: CALLBACK_MODAL,
    data: {
      custom_id: id,
      title: truncate(`Add ${form.name}: ${subject.subject}`, 45),
      components: form.fields.map(fieldComponent),
    },
  });
}

function readForm(interaction: ResourceInteraction): Record<string, string> {
  const values: Record<string, string> = {};
  for (const { component } of interaction.data?.components ?? []) {
    if (!component) continue;
    const value = (component.value ?? component.values?.[0] ?? "").trim();
    if (value) values[component.custom_id] = value;
  }
  return values;
}

type Message = { content: string; embeds: unknown[]; components: unknown[] };

const plain = (content: string): Message => ({ content, embeds: [], components: [] });

const button = (style: number, label: string, id: string) => ({
  type: 2,
  style,
  label,
  custom_id: id,
});
const row = (...components: unknown[]) => ({ type: 1, components });

const RETRY_EDIT_MS = 1500;

/**
 * Does the slow part after Discord has its reply, then fills in the message.
 * `onFailure` gets the website's reason, or null when it gave none.
 */
function finishInBackground(
  interaction: ResourceInteraction,
  work: () => Promise<Message>,
  onFailure: (reason: string | null) => Message,
): void {
  const { application_id: applicationId, token } = interaction;
  void (async () => {
    let message: Message;
    try {
      message = await work();
    } catch (err) {
      if (!(err instanceof WebsiteError)) console.error("[resources] Request failed:", err);
      message = onFailure(err instanceof WebsiteError ? err.message : null);
    }
    if (!applicationId || !token) return;
    try {
      await editOriginalInteractionResponse(applicationId, token, message);
    } catch {
      // A quick answer can beat our first reply to Discord, which then refuses it.
      await new Promise((resolve) => setTimeout(resolve, RETRY_EDIT_MS));
      await editOriginalInteractionResponse(applicationId, token, message);
    }
  })().catch((err) => console.error("[resources] Couldn't update the message:", err));
}

function submitForm(interaction: ResourceInteraction, user: InteractionUser): Response {
  const [, , section, ...slug] = interaction.data!.custom_id!.split(":");
  const values = readForm(interaction);

  finishInBackground(
    interaction,
    async () => {
      const preview = await prepareResource({ slug: slug.join(":"), section, values, actor: user });
      return {
        content: "",
        embeds: [
          {
            title: truncate(`${preview.subject} · ${preview.sectionLabel}`, 256),
            description: "Not published yet. Check it, then press **Publish**.",
            color: BLURPLE,
            fields: [
              ...preview.fields.map((f) => ({ name: f.name, value: truncate(f.value, 1024) })),
              ...(preview.alsoIn.length
                ? [
                    {
                      name: "⚠️ This link is already on the page",
                      value: truncate(preview.alsoIn.join("\n"), 1024),
                    },
                  ]
                : []),
            ],
          },
        ],
        components: [
          row(
            button(3, "Publish", customId("publish", preview.id)),
            button(2, "Cancel", customId("cancel", preview.id)),
          ),
        ],
      };
    },
    // A form can't be reopened with its answers, so give them back to copy.
    (reason) => ({
      content: `❌ ${reason ?? "I couldn't reach the website."} Nothing was added. Here's what you typed:`,
      embeds: [
        {
          color: GREY,
          fields: Object.entries(values).map(([name, value]) => ({
            name,
            value: truncate(value, 1024),
          })),
        },
      ],
      components: [],
    }),
  );
  return jsonResponse(deferredEphemeralMessage());
}

const UNCONFIRMED =
  "I couldn't confirm that with the website. Check the subject's page before trying again.";

/** Keeps a button to retry, so nobody has to fill in the form again. */
const failed = (reason: string | null, action: string, id: string): Message => ({
  ...plain(`❌ ${reason ?? UNCONFIRMED}`),
  components: [row(button(2, "Try again", customId(action, id)))],
});

/** Replaces the message at once, so the buttons can't be pressed twice. */
const updateMessage = (message: Message) =>
  jsonResponse({ type: CALLBACK_UPDATE_MESSAGE, data: message });

function pressButton(interaction: ResourceInteraction, user: InteractionUser): Response {
  const [, action, id] = interaction.data!.custom_id!.split(":");
  if (action === "cancel") return updateMessage(plain("Cancelled. Nothing was added."));

  if (action === "publish") {
    finishInBackground(
      interaction,
      async () => {
        const added = await publishResource(id, user);
        return {
          content: "",
          embeds: [
            {
              title: truncate(`Published: ${added.title}`, 256),
              url: `${getSiteUrl()}/resources/${encodeURIComponent(added.slug)}`,
              description: `It's under **${added.sectionLabel}** on the ${added.subject} page. The page can take a refresh or two to show it.`,
              color: GREEN,
            },
          ],
          components: [row(button(4, "Undo", customId("undo", id)))],
        };
      },
      (reason) => failed(reason, "publish", id),
    );
    return updateMessage(plain("Publishing…"));
  }

  if (action === "undo") {
    finishInBackground(
      interaction,
      async () => {
        const removed = await undoResource(id, user);
        return plain(`Undone. "${removed.title}" is off the ${removed.subject} page.`);
      },
      (reason) => failed(reason, "undo", id),
    );
    return updateMessage(plain("Undoing…"));
  }

  return reply("Unknown button.");
}

const TYPE_COMMAND = 2;
const TYPE_BUTTON = 3;
const TYPE_AUTOCOMPLETE = 4;
const TYPE_FORM = 5;

export async function handleResourceInteraction(
  interaction: ResourceInteraction,
): Promise<Response> {
  const user = allowedUser(interaction);
  if (!user) {
    return interaction.type === TYPE_AUTOCOMPLETE
      ? jsonResponse({ type: CALLBACK_AUTOCOMPLETE, data: { choices: [] } })
      : reply("Only admins and moderators can add resources.");
  }
  switch (interaction.type) {
    case TYPE_AUTOCOMPLETE:
      return autocompleteSubjects(interaction);
    case TYPE_COMMAND:
      return openForm(interaction);
    case TYPE_FORM:
      return submitForm(interaction, user);
    case TYPE_BUTTON:
      return pressButton(interaction, user);
    default:
      return reply("Unknown action.");
  }
}
