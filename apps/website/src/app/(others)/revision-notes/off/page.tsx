import RevisionNotes from "@/components/study/RevisionNotes";

export const metadata = { title: "Revision notes | r/alevel", alternates: { canonical: "/revision-notes" }, robots: { index: false } };

/** `/revision-notes` while the only course that has any is switched off. The proxy sends it here. See lib/course/address-options. */
export default function RevisionNotesOff() {
  return <RevisionNotes courses={[]} />;
}
