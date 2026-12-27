import { courseSettings } from "@/lib/course/settings";
import type { ActiveItemKind } from "./types";

// Links between the staff pages. Client-safe.

export const STAFF_BASE = `/admin/courses/${courseSettings.staffSlug}`;

type Ref = { kind: ActiveItemKind; topicId: string; ref: string };
const path = ({ kind, topicId, ref }: Ref) => `${kind}/${topicId}/${ref}`;

/** One lesson section or question. `revision` opens an older one. */
export const itemHref = (item: Ref, revision?: number) => `${STAFF_BASE}/${path(item)}${revision ? `?revision=${revision}` : ""}`;
export const editHref = (item: Ref) => `${STAFF_BASE}/${path(item)}/edit`;
export const newQuestionHref = (topicId: string, skill?: string) => `${STAFF_BASE}/new?topic=${topicId}${skill ? `&skill=${skill}` : ""}`;
/** What a student would get, without the admin menu around it. 0 is the draft. */
export const previewHref = (item: Ref, revision: number, view?: "quick") =>
  `${STAFF_BASE}/preview/${path(item)}/${revision}${view ? `?view=${view}` : ""}`;
