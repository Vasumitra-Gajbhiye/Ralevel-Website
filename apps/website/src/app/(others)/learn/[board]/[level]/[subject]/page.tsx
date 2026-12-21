import { getCourses } from "@/lib/course/catalogue";
import { levelPath } from "@/lib/curriculum-routes";
import { notFound, redirect } from "next/navigation";

type Props = { params: Promise<{ board: string; level: string; subject: string }> };

/** A link without a syllabus code opens the course when only one can be meant. */
export default async function SubjectWithoutCode({ params }: Props) {
  const { board, level, subject } = await params;
  const courses = (await getCourses()).filter(
    (c) => c.board === board && c.level === level && c.subject === subject,
  );
  if (!courses.length) notFound();
  redirect(courses.length === 1 ? courses[0].href : levelPath(board, level));
}
