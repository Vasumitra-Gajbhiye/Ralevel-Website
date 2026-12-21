import type { ResourceCMSSections } from "@/types/resources2";

export type StudyResource = {
  title: string;
  href: string;
  detail?: string;
  board?: string;
  year?: string;
  image?: string;
};
export type ResourceGroup = {
  id: string;
  label: string;
  items: StudyResource[];
};
export type Resource = Partial<ResourceCMSSections> & {
  pastPapers?: { year: number | string; board: string; link: string }[];
  pdfBooks?: { title: string; source?: string; link: string; cover?: string }[];
};

const resourceLink = /^(https?:\/\/|\/[^/])/i;
const cambridge =
  "https://www.cambridgeinternational.org/programmes-and-qualifications/";
const archives = new Map([
  ["history", "history-9489"],
  ["law", "law-9084"],
  ["drama", "drama-9482"],
  ["sociology", "sociology-9699"],
  ["art-and-design", "art-and-design-9479"],
  ["media-studies", "media-studies-9607"],
  ["music", "music-9483"],
]);

// Blank CMS rows are placeholders, not sets of papers. Keep the index and
// subject page in sync, without claiming a particular year is available.
export function publishedPapers(rows: Resource["pastPapers"] = [], slug = "") {
  const papers = rows.filter((p) => resourceLink.test(p.link));
  if (papers.length || !rows.some((p) => p.board === "CAIE")) return papers;
  const course = archives.get(slug);
  const link =
    cambridge +
    (course
      ? "cambridge-international-as-and-a-level-" + course + "/past-papers/"
      : "cambridge-advanced/cambridge-international-as-and-a-levels/subjects/");
  return [{ board: "CAIE", year: "", link }];
}

export function groupResources(resource: Resource, slug = ""): ResourceGroup[] {
  const groups: ResourceGroup[] = [
    {
      id: "notes",
      label: "Revision notes",
      items: (resource.notes ?? []).map((n) => ({
        title: n.title,
        href: n.link,
        detail: [n.source, ...(n.tags ?? [])].filter(Boolean).join(" · "),
      })),
    },
    {
      id: "papers",
      label: "Past papers",
      items: publishedPapers(resource.pastPapers, slug)
        .map((p) => ({
          title: p.year
            ? p.board + " · " + p.year
            : archives.has(slug)
              ? "Cambridge past papers and mark schemes"
              : "Cambridge AS & A Level subjects",
          detail: p.year
            ? undefined
            : archives.has(slug)
              ? "Browse available papers on the exam board’s website."
              : "Choose your syllabus, then open Past papers on the Cambridge website.",
          href: p.link,
          year: String(p.year),
          board: p.board,
        }))
        .sort((a, b) => b.year.localeCompare(a.year)),
    },
    {
      id: "syllabus",
      label: "Syllabus",
      items: (resource.syllabus ?? []).map((s) => ({
        title: s.title,
        href: s.link,
        detail: s.board,
      })),
    },
    {
      id: "worksheets",
      label: "Worksheets",
      items: (resource.worksheets ?? []).map((w) => ({
        title: w.title,
        href: w.link,
        detail: [w.board, w.topic, w.difficulty, w.yearRange]
          .filter(Boolean)
          .join(" · "),
      })),
    },
    {
      id: "videos",
      label: "YouTube channels",
      items: (resource.youtubeChannel ?? []).map((c) => ({
        title: c.channel,
        href: c.channelUrl,
        detail: c.description,
        image: c.thumbnail,
      })),
    },
    {
      id: "yt-playlists",
      label: "Playlists",
      items: (resource.youtubePlaylist ?? []).map((p) => ({
        title: p.title,
        href: p.playlistUrl,
        detail: [p.type, p.description].filter(Boolean).join(" · "),
        image: p.thumbnail,
      })),
    },
    {
      id: "pdf-books",
      label: "PDF books",
      items: (resource.pdfBooks ?? []).map((b) => ({
        title: b.title,
        href: b.link,
        detail: b.source,
        image: b.cover,
      })),
    },
    {
      id: "books",
      label: "Textbooks",
      items: (resource.books ?? []).map((b) => ({
        title: b.title,
        href: b.buy,
        detail: b.edition,
        image: b.cover,
      })),
    },
    {
      id: "tools",
      label: "Tools",
      items: (resource.tools ?? []).map((t) => ({
        title: t.name,
        href: t.url,
        detail: t.description,
      })),
    },
  ];
  return groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => i.title && resourceLink.test(i.href)),
    }))
    .filter((g) => g.items.length);
}
