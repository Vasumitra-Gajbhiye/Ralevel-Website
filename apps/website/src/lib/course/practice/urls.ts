// Addresses for practice. Client-safe.

const query = (params: [string, string | number | undefined][]) => {
  const text = params
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(value!)}`)
    .join("&");
  return text && `?${text}`;
};

/** "cambridge/physics/9702/2025-2027" → "cambridge-physics-9702" */
export const courseSlug = (key: string) => key.split("/").slice(0, 3).join("-");

type Scope = {
  /** Course key with exam years. */
  course: string;
  topics: readonly string[];
  /** Keep the exam years in the address, because the student arrived with them. */
  explicitEdition?: boolean;
};

const scope = ({ course, topics, explicitEdition }: Scope): [string, string | undefined][] => [
  ["course", courseSlug(course)],
  ["topic", topics.join(",") || undefined],
  ["syllabus", explicitEdition ? course.split("/")[3] : undefined],
];

/** Choose what to practise, with these topics ticked. */
export const setupHref = (to: Scope) => "/practice" + query(scope(to));

/** Starts a new set straight away. */
export const startHref = ({ section, count, repeats, ...to }: Scope & { section?: string; count?: number; repeats?: boolean }) =>
  "/practice/session" + query([...scope(to), ["section", section], ["count", count], ["repeats", repeats ? 1 : undefined]]);

/**
 * Checks missed ideas again, one new question on each. `early` is for
 * practising before the check is due. `repeats` is for an idea with nothing
 * new left: a question answered before, which is practice and clears nothing.
 */
export const reviewHref = ({
  review,
  early,
  repeats,
  ...to
}: Scope & { review: readonly string[]; early?: boolean; repeats?: boolean }) =>
  "/practice/session" +
  query([...scope(to), ["review", review.join(",")], ["early", early ? 1 : undefined], ["repeats", repeats ? 1 : undefined]]);

export const MISTAKES_HREF = "/practice/mistakes";

/** One saved set. */
export const sessionHref = (id: string) => `/practice/session?id=${encodeURIComponent(id)}`;
