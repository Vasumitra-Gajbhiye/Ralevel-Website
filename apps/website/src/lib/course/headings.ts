/** Heading text with Markdown and maths delimiters removed, for matching. */
export function normalizeHeading(text: string): string {
  return text
    .replace(/[`*_$\\]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
