// Identity rules shared by every course edition. Client-safe: no database
// imports. See docs/plans/physics-9702-quality.md, "Identity and versions".

/** A route board slug, as used under /learn. */
export type BoardSlug = "cambridge" | "edexcel-uk" | "edexcel-ial" | "aqa" | "ocr" | "wjec";

/** Content stages within one edition. Full A Level is a pathway, not a stage. */
export type Stage = "as" | "a2";
export type Pathway = "as" | "a2" | "full";

export const PATHWAYS: readonly Pathway[] = ["as", "a2", "full"];

/**
 * Compares syllabus identifiers such as "2.9", "2.10" and "10.1" by integer
 * segment, so 2.10 follows 2.9 and chapter 10 follows chapter 9. Non-numeric
 * segments fall back to a numeric-aware string comparison.
 */
export function compareSyllabusIds(a: string, b: string): number {
  const left = a.split(".");
  const right = b.split(".");
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    if (left[i] === undefined) return -1;
    if (right[i] === undefined) return 1;
    const x = /^\d+$/.test(left[i]) ? Number(left[i]) : NaN;
    const y = /^\d+$/.test(right[i]) ? Number(right[i]) : NaN;
    const diff =
      Number.isNaN(x) || Number.isNaN(y)
        ? left[i].localeCompare(right[i], "en", { numeric: true })
        : x - y;
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Sorts a copy of `items` by a syllabus identifier. */
export function sortBySyllabusId<T>(items: readonly T[], id: (item: T) => string): T[] {
  return [...items].sort((a, b) => compareSyllabusIds(id(a), id(b)));
}

/**
 * Maps the board labels used by different parts of the site to a route board.
 * Flashcards and resources say "CAIE"; routes say "cambridge". "Edexcel" alone
 * is ambiguous between the UK and International syllabuses, so it maps to null.
 */
export function normalizeBoard(value: string): BoardSlug | null {
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  switch (key) {
    case "caie":
    case "cie":
    case "cambridge":
    case "cambridge-international":
      return "cambridge";
    case "aqa":
      return "aqa";
    case "ocr":
      return "ocr";
    case "wjec":
    case "wjec/eduqas":
    case "eduqas":
      return "wjec";
    case "edexcel-uk":
      return "edexcel-uk";
    case "edexcel-ial":
      return "edexcel-ial";
    default:
      return null;
  }
}

/**
 * Maps a level label to what it means for a course. "AS", "as-level" and "as"
 * are the AS stage. "A2" (flashcards' legacy value) is the additional A Level
 * stage. "a-level" or "A Level" means the full pathway, AS plus additional.
 */
export function normalizeLevel(
  value: string,
): { kind: "stage"; stage: Stage } | { kind: "pathway"; pathway: "full" } | null {
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (key === "as" || key === "as-level") return { kind: "stage", stage: "as" };
  if (key === "a2" || key === "a2-level" || key === "additional") return { kind: "stage", stage: "a2" };
  if (key === "a-level" || key === "alevel" || key === "full") return { kind: "pathway", pathway: "full" };
  return null;
}

/** The stages a pathway includes, AS first. */
export function pathwayStages(pathway: Pathway): Stage[] {
  return pathway === "full" ? ["as", "a2"] : [pathway];
}

export function isPathway(value: unknown): value is Pathway {
  return typeof value === "string" && (PATHWAYS as readonly string[]).includes(value);
}

/** Exam-year span such as "2025-2027". */
export type Years = `${number}-${number}`;

export function isYears(value: unknown): value is Years {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{4})$/.exec(value);
  return !!match && Number(match[1]) <= Number(match[2]);
}

export function yearsInclude(years: Years, examYear: number): boolean {
  const [first, last] = years.split("-").map(Number);
  return examYear >= first && examYear <= last;
}

/** A course edition key, such as "cambridge/physics/9702/2025-2027". */
export type CourseKey = `${BoardSlug}/${string}/${string}/${Years}`;

export function courseKey(parts: {
  board: BoardSlug;
  subject: string;
  code: string;
  years: Years;
}): CourseKey {
  return `${parts.board}/${parts.subject}/${parts.code}/${parts.years}`;
}

/**
 * A syllabus point scoped to its edition and stage. Two editions may share a
 * point number with a different meaning, so the number alone is never a key.
 */
export type PointKey = `${CourseKey}/${Stage}/${string}`;

export function pointKey(course: CourseKey, stage: Stage, pointId: string): PointKey {
  return `${course}/${stage}/${pointId}`;
}

/** "2025-2027" → "2025–2027", for reading. Kept out of view.ts, which brings the whole syllabus into the page. */
export const yearsLabel = (years: string) => years.replace("-", "–");
