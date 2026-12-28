import PracticeStart from "@/components/practice/PracticeStart";
import { practiceEntries } from "@/lib/course/practice/bank";
import { readPracticeParams, type Params } from "@/lib/course/practice/request";
import { notFound, redirect } from "next/navigation";

export { metadata } from "../page";

/** `/practice` for an address with a query, or while the course is switched off. The proxy sends it here. See lib/course/address-options. */
export default async function PracticeSetupPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  if (!practiceEntries().length) redirect("/mcq-practice");
  const request = readPracticeParams(params);
  if (!request) notFound();
  return <PracticeStart request={request} />;
}
