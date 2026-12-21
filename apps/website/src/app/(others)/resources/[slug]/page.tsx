import { RememberStudy } from "@/components/study/ResumeStudy";
import { groupResources } from "@/lib/study-resources";
import {
  getResource,
  getResourceForGenerateMetadata,
  getResourceForStaticParams,
} from "@/controller/resourceController";
import { getCourses } from "@/lib/course/catalogue";
import { hasFlashcards } from "@/lib/flashcards/public";
import { notFound } from "next/navigation";
import ResourceClient from "./ResourceClient";

export const revalidate = 864000;

/* -----------------------------
   Static params (SSG paths)
------------------------------ */
export async function generateStaticParams() {
  const docs = await getResourceForStaticParams();

  return docs;
}

/* -----------------------------
   Metadata (SEO)
------------------------------ */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const doc = await getResourceForGenerateMetadata(slug);

  if (!doc) {
    return { title: "Resource not found" };
  }

  return {
    title: `${doc.subject} Resources | r/alevel Repository`,
    description: `A curated collection of ${doc.subject} notes, syllabus, past papers, videos and tools for A-Level.`,
    openGraph: {
      title: `${doc.subject} Resources | r/alevel`,
      description: `Curated ${doc.subject} resources for A-Level students.`,
    },
  };
}

/* -----------------------------
   Page
------------------------------ */
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const resource = await getResource(slug);

  if (!resource) {
    notFound();
  }

  const courses = (await getCourses()).filter((c) => c.subject === slug);

  return (
    <>
      <RememberStudy title={resource.subject + " resources"} />
      <ResourceClient
        slug={slug}
        subject={resource.subject}
        groups={groupResources(resource, slug)}
        flashcards={await hasFlashcards(slug)}
        courses={courses.map((c) => ({
          href: c.href,
          title: c.title,
          detail: `${c.boardLabel} ${c.levelLabel}`,
        }))}
      />
    </>
  );
}
