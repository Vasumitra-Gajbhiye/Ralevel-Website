import CoursePage, { generateMetadata as metadataOf } from "@/app/(others)/learn/[board]/[level]/[subject]/[subjectCode]/page";
import { twinOf } from "@/lib/course/address-twin";

// The course page for an address with exam years, or while the course is switched off. See lib/course/address-options.
export const revalidate = 86400;
export const generateStaticParams = () => [];
const twin = twinOf(CoursePage, metadataOf);
export const generateMetadata = twin.metadata;
export default twin.page;
