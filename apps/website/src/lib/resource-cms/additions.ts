// Adding or removing a single item on a subject page. Pure functions, used by
// the Discord /add-resource command.

import { validateResourceCMSDraftPayload } from "@/lib/validation/resource-cms";
import type { EditableSection, ResourceCMSSections } from "@/types/resources2";
import { CMS_SECTIONS, extractCMSSections, getFieldLabel } from "./diff";

export type ResourceItem = Record<string, unknown>;

/** The fields holding an item's name and link; they differ per section. */
export const ITEM_KEYS: Record<EditableSection, { title: string; link: string }> = {
  syllabus: { title: "title", link: "link" },
  notes: { title: "title", link: "link" },
  worksheets: { title: "title", link: "link" },
  tools: { title: "name", link: "url" },
  books: { title: "title", link: "buy" },
  youtubeChannel: { title: "channel", link: "channelUrl" },
  youtubePlaylist: { title: "title", link: "playlistUrl" },
};

const TRACKING_PARAM = /^(utm_.*|si|fbclid|gclid)$/i;

/** Two links with the same key open the same page. */
export function linkKey(raw: unknown): string {
  const value = typeof raw === "string" ? raw.trim() : "";
  try {
    const url = new URL(value);
    for (const name of [...url.searchParams.keys()]) {
      if (TRACKING_PARAM.test(name)) url.searchParams.delete(name);
    }
    const host = url.host.replace(/^www\./, "");
    return `${host}${url.pathname.replace(/\/+$/, "")}${url.search}${url.hash}`;
  } catch {
    return value;
  }
}

const withScheme = (link: string) =>
  link && !/^[a-z][a-z\d+.-]*:/i.test(link) ? `https://${link}` : link;

/** Validates what was typed with the same rules as the CMS. Throws a readable Error. */
export function buildResourceItem(
  section: EditableSection,
  values: Record<string, string>,
): ResourceItem {
  const { link } = ITEM_KEYS[section];
  const input = { ...values, [link]: withScheme((values[link] ?? "").trim()) };

  let item: ResourceItem;
  try {
    item = validateResourceCMSDraftPayload({ [section]: [input] })[section]![0];
  } catch (error) {
    const message = error instanceof Error ? error.message : "That resource is invalid";
    const reason = message.replace(/^.*? item \d+: /, "");
    throw new Error(reason.charAt(0).toUpperCase() + reason.slice(1));
  }
  // Match what the database stores, or the draft and an open request's copy of
  // this item would hash differently and block its approval.
  if (section === "notes") item.tags ??= [];
  return Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined));
}

export function findByLink(
  items: unknown,
  section: EditableSection,
  item: ResourceItem,
): ResourceItem | undefined {
  if (!Array.isArray(items)) return undefined;
  const { link } = ITEM_KEYS[section];
  return items.find((other) => linkKey(other?.[link]) === linkKey(item[link]));
}

/** Other sections of the page that already have this link. */
export function sectionsWithLink(
  sections: ResourceCMSSections,
  section: EditableSection,
  item: ResourceItem,
): { section: EditableSection; title: string }[] {
  const key = linkKey(item[ITEM_KEYS[section].link]);
  return CMS_SECTIONS.filter((other) => other !== section).flatMap((other) => {
    const keys = ITEM_KEYS[other];
    const match = (sections[other] as ResourceItem[]).find((i) => linkKey(i[keys.link]) === key);
    return match ? [{ section: other, title: String(match[keys.title]) }] : [];
  });
}

export function withItem(
  sections: ResourceCMSSections,
  section: EditableSection,
  item: ResourceItem,
): ResourceCMSSections {
  if (findByLink(sections[section], section, item)) return sections;
  return extractCMSSections({ ...sections, [section]: [...sections[section], item] });
}

/** Matches on name and link, so an item someone has since edited is left alone. */
export function itemMatcher(section: EditableSection, item: ResourceItem): ResourceItem {
  const { title, link } = ITEM_KEYS[section];
  return { [title]: item[title], [link]: item[link] };
}

export function withoutItem(
  sections: ResourceCMSSections,
  section: EditableSection,
  item: ResourceItem,
): ResourceCMSSections {
  const matcher = Object.entries(itemMatcher(section, item));
  return extractCMSSections({
    ...sections,
    [section]: (sections[section] as ResourceItem[]).filter(
      (other) => !matcher.every(([key, value]) => other[key] === value),
    ),
  });
}

/** Labelled values for the Discord preview. */
export function describeItem(item: ResourceItem): { name: string; value: string }[] {
  return Object.entries(item)
    .map(([key, value]) => ({
      name: getFieldLabel(key),
      value: Array.isArray(value) ? value.join(", ") : String(value),
    }))
    .filter((field) => field.value);
}
