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
  href: string;
  keywords?: string;
};

export type StudyCatalogue = {
  subjects: StudySubject[];
  topics: StudyLink[];
  decks: StudyLink[];
};

export function normalizeStudyQuery(value: string) {
  return value
    .toLowerCase()
    .replace(/\bmaths?\b/g, "mathematics")
    .replace(/\bcs\b/g, "computer science")
    .replace(/\b(cie|cambridge)\b/g, "caie")
    .replace(/\bmcqs?\b/g, "practice")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function matchesStudyQuery(text: string, query: string) {
  const haystack = normalizeStudyQuery(text);
  return normalizeStudyQuery(query)
    .split(" ")
    .every((word) => haystack.includes(word));
}

export function subjectKeywords(s: StudySubject) {
  return [s.subject, ...s.boards, ...s.codes].join(" ");
}

export function searchIndex({
  subjects,
  topics,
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
        detail: "Revision notes",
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
    ...items,
    ...topics,
    ...decks,
    {
      title: "Past papers",
      detail: "Browse by board and year",
      href: "/past-papers",
    },
    { title: "Revision notes", detail: "Browse subjects", href: "/notes" },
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
  const rank = (item: StudyLink) => {
    const title = normalizeStudyQuery(item.title);
    if (title === q) return 0;
    if (title.startsWith(q)) return 1;
    if (title.includes(q)) return 2;
    return item.detail === "Resources" ? 3 : 4;
  };
  return items
    .filter((item) =>
      matchesStudyQuery([item.title, item.detail, item.keywords].join(" "), q),
    )
    .sort((a, b) => rank(a) - rank(b));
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
