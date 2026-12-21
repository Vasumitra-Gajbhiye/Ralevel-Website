import SubjectBreadcrumb from "@/components/curriculum/SubjectBreadcrumb";
import { formatSubjectLabel } from "@/lib/curriculum-labels";
import { getGlossaryTerms, getSubjectPathsForStaticParams } from "@/lib/data/curriculum";
import type { GlossaryTerm } from "@/lib/glossary-filter";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GlossaryList from "./components/GlossaryList";

export const revalidate = 86400;

export async function generateStaticParams() {
  return getSubjectPathsForStaticParams();
}

type Params = {
  board: string;
  level: string;
  subject: string;
  subjectCode: string;
};

async function load({ board, level, subject, subjectCode }: Params) {
  const rows = (await getGlossaryTerms(board, level, subject, subjectCode)) as Partial<GlossaryTerm>[];
  // Plain objects only: the list is a client component.
  const terms: GlossaryTerm[] = rows
    .filter((r) => r.term && r.definition)
    .map((r) => ({
      term: String(r.term),
      definition: String(r.definition),
      slug: String(r.slug ?? r.term),
    }));
  return terms;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { subject, subjectCode } = await params;
  const label = formatSubjectLabel(subject);
  return {
    title: `${label} ${subjectCode} glossary | r/alevel`,
    description: `Key ${label.toLowerCase()} terms and definitions for ${label} ${subjectCode}.`,
  };
}

export default async function SubjectGlossary({ params }: { params: Promise<Params> }) {
  const route = await params;
  const terms = await load(route);
  if (!terms.length) notFound();

  const label = formatSubjectLabel(route.subject);

  return (
    <div className="study-wrap py-10">
      <div className="max-w-3xl">
        <SubjectBreadcrumb
          className="mb-6"
          board={route.board}
          level={route.level}
          subject={route.subject}
          subjectCode={route.subjectCode}
          currentPage="Glossary"
        />
        <h1 className="study-title">{label} glossary</h1>
        <p className="mb-8 mt-3 text-slate-600">
          Key terms and definitions for {label} {route.subjectCode}.
        </p>
        <GlossaryList terms={terms} />
      </div>
    </div>
  );
}
