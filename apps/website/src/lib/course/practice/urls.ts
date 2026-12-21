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

/** A set saved on this device. */
export const sessionHref = (id: string) => `/practice/session?id=${encodeURIComponent(id)}`;
