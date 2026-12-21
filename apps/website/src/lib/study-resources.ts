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

export function groupResources(resource: Resource): ResourceGroup[] {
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
      items: (resource.pastPapers ?? [])
        .map((p) => ({
          title: p.board + " · " + p.year,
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
      items: g.items.filter(
        (i) => i.title && /^(https?:\/\/|\/[^/])/i.test(i.href),
      ),
    }))
    .filter((g) => g.items.length);
}
