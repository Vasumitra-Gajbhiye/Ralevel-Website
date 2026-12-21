export type GlossaryTerm = { term: string; definition: string; slug: string };

export type GlossaryGroup = { letter: string; terms: GlossaryTerm[] };

const norm = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/** Terms whose name or definition contains every word typed. */
export function filterTerms(terms: GlossaryTerm[], query: string): GlossaryTerm[] {
  const words = norm(query).split(" ").filter(Boolean);
  if (!words.length) return terms;
  return terms.filter((t) => {
    const haystack = norm(`${t.term} ${t.definition}`);
    return words.every((w) => haystack.includes(w));
  });
}

export function letterOf(term: string): string {
  const first = term.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

/** Sorted terms grouped by first letter, groups in alphabetical order. */
export function groupByLetter(terms: GlossaryTerm[]): GlossaryGroup[] {
  const sorted = [...terms].sort((a, b) => a.term.localeCompare(b.term));
  const groups = new Map<string, GlossaryTerm[]>();
  for (const term of sorted) {
    const letter = letterOf(term.term);
    groups.set(letter, [...(groups.get(letter) ?? []), term]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)))
    .map(([letter, list]) => ({ letter, terms: list }));
}
