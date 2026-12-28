import PracticeStart from "@/components/practice/PracticeStart";
import { practiceEntries } from "@/lib/course/practice/bank";
import { readPracticeParams } from "@/lib/course/practice/request";
import { notFound, redirect } from "next/navigation";

export const metadata = {
  title: "Practice | r/alevel",
  description: "Short sets of A Level questions with hints, feedback and worked solutions.",
  robots: { index: false },
};

/**
 * The same for everyone, so it is kept between visits. An address that asks for a course or topic is opened by
 * ./setup instead: reading the query here would build this page for every visit.
 */
export default function PracticePage() {
  // Without reviewed questions the older quizzes are still the practice page.
  if (!practiceEntries().length) redirect("/mcq-practice");
  const request = readPracticeParams({});
  if (!request) notFound();
  return <PracticeStart request={request} />;
}
