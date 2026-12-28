import ChapterPage, { generateMetadata as metadataOf } from "@/app/(others)/learn/[board]/[level]/[subject]/[subjectCode]/[chapter]/page";
import { twinOf } from "@/lib/course/address-twin";

export const revalidate = 86400;
export const generateStaticParams = () => [];
const twin = twinOf(ChapterPage, metadataOf);
export const generateMetadata = twin.metadata;
export default twin.page;
