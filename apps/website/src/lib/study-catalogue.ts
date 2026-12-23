export type StudySubject = {
  slug: string;
  subject: string;
  notes: number;
  codes: string[];
  boards: string[];
  papers: { board: string; year: string }[];
};

export type StudyLink = {
  title: string;
  detail: string;
  /** What it is for. Shown to tell similar results apart, and never searched. */
  purpose?: string;
  href: string;
  keywords?: string;
  kind?: "course" | "lesson" | "section" | "practice";
  /** Exact syllabus reference: "9702" for a course, "2.1" for a lesson. */
  ref?: string;
  /** Subject slug. Set on courses. */
  subject?: string;
};

export type StudyCatalogue = {
  subjects: StudySubject[];
  courses: StudyLink[];
  topics: StudyLink[];
  sections: StudyLink[];
  decks: StudyLink[];
};

export function normalizeStudyQuery(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/\bmaths?\b/g, "mathematics")
      .replace(/\bcs\b/g, "computer science")
      .replace(/\b(cie|cambridge)\b/g, "caie")
      .replace(/\bmcqs?\b/g, "practice")
      .replace(/[^a-z0-9.]+/g, " ")
      // Keep a full stop only between digits, so "2.1" stays one token.
      .replace(/\.+/g, (dots, at: number, all: string) =>
        dots.length === 1 && /\d/.test(all[at - 1]) && /\d/.test(all[at + 1])
          ? "."
          : " ",
      )
      .replace(/\s+/g, " ")
      .trim()
  );
}

const isReference = (word: string) => /^\d+(\.\d+)+$/.test(word);

export function matchesStudyQuery(text: string, query: string) {
  const haystack = normalizeStudyQuery(text);
  const tokens = haystack.split(" ");
  return normalizeStudyQuery(query)
    .split(" ")
    .every((word) => {
      // "2.1" matches the reference 2.1 and its children, never 12.1 or 2.10.
      if (isReference(word))
        return tokens.some((t) => t === word || t.startsWith(word + "."));
      if (haystack.includes(word)) return true;
      // "graphs" also finds "graph"; "stress" and "maths" are left alone.
      return (
        word.length > 4 && /[^s]s$/.test(word) && haystack.includes(word.slice(0, -1))
      );
    });
}

export function subjectKeywords(s: StudySubject) {
  return [s.subject, ...s.boards, ...s.codes].join(" ");
}

export function searchIndex({
  subjects,
  courses,
  topics,
  sections,
  decks,
}: StudyCatalogue): StudyLink[] {
  const items: StudyLink[] = [];
  for (const s of subjects) {
    const href = "/resources/" + s.slug;
    const keywords = subjectKeywords(s);
    items.push({ title: s.subject, detail: "Resources", href, keywords });
    if (s.notes)
      items.push({
        title: s.subject + " notes",
        detail: "Community notes",
        href: href + "#notes",
        keywords,
      });
    if (s.papers.length)
      items.push({
        title: s.subject + " past papers",
        detail: "Exam papers",
        href: href + "#papers",
        keywords: [keywords, ...s.papers.map((p) => p.year)].join(" "),
      });
    if (s.boards.length)
      items.push({
        title: s.subject + " syllabus",
        detail: "Specifications",
        href: href + "#syllabus",
        keywords,
      });
  }
  return [
    ...courses,
    ...topics,
    ...sections,
    ...items,
    ...decks,
    {
      title: "Past papers",
      detail: "Browse by board and year",
      href: "/past-papers",
    },
    { title: "Notes", detail: "Browse subjects", href: "/notes", keywords: "Revision notes" },
    { title: "Flashcards", detail: "Browse decks", href: "/flashcards" },
    {
      title: "Quick practice",
      detail: "Multiple choice",
      href: "/mcq-practice",
    },
    {
      title: "Theory practice",
      detail: "Written answers",
      href: "/theory-practice",
    },
  ];
}

export function searchStudy(items: StudyLink[], query: string) {
  const q = normalizeStudyQuery(query);
  if (!q) return [];
  const words = q.split(" ");
  const reference = words.find(isReference);
  const rank = (item: StudyLink) => {
    const title = normalizeStudyQuery(item.title);
    const own = [item.subject, item.ref, title].join(" ");
    const isCode =
      !reference &&
      item.kind === "course" &&
      !!item.ref &&
      words.includes(item.ref) &&
      words.every((w) => own.split(" ").includes(w));
    if (isCode || (reference && item.ref === reference)) return 0;
    if (
      reference &&
      item.kind === "section" &&
      normalizeStudyQuery(item.keywords ?? "").split(" ").includes(reference)
    )
      return 1;
    if (title === q) return 2;
    if (title.startsWith(q)) return 3;
    if (item.kind === "section" || item.kind === "lesson") return 4;
    if (title.includes(q)) return 5;
    return 6;
  };
  return items
    .filter((item) =>
      matchesStudyQuery([item.title, item.detail, item.keywords].join(" "), q),
    )
    .map((item, order) => ({ item, order, score: rank(item) }))
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .map(({ item }) => item);
}

export function filterSubjects(
  subjects: StudySubject[],
  query: string,
  board = "",
  year = "",
) {
  return subjects.flatMap((subject) => {
    if (!matchesStudyQuery(subjectKeywords(subject), query)) return [];
    if (!board && !year) return [subject];
    const papers = subject.papers.filter(
      (p) => (!board || p.board === board) && (!year || p.year === year),
    );
    return papers.length ? [{ ...subject, papers }] : [];
  });
}
