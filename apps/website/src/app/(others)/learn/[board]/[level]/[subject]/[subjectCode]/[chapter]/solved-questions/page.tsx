import ChapterUnavailable, { chapterUnavailableMetadata } from "../components/ChapterUnavailable";
import type { ChapterParams } from "../components/ChapterUnavailable";

type Props = { params: Promise<ChapterParams> };

export const generateMetadata = ({ params }: Props) =>
  chapterUnavailableMetadata("Worked questions", params);

export default function Page({ params }: Props) {
  return (
    <ChapterUnavailable
      params={params}
      heading="No worked questions for this chapter yet"
      body="We haven’t published any. The notes for each lesson cover the same ideas."
    />
  );
}
