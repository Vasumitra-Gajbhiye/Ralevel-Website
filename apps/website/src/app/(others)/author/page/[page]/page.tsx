import { pageNumber } from "@/lib/paged";
import { pagedHref } from "@/lib/paged-href";
import AuthorListPage from "../../AuthorListPage";

type Props = { params: Promise<{ page: string }> };

export const revalidate = 300;
// Built when first asked for, then kept.
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: Props) {
  return { alternates: { canonical: pagedHref("/author", Number((await params).page)) } };
}

export default async function MoreAuthors({ params }: Props) {
  return <AuthorListPage page={pageNumber((await params).page, "/author")} />;
}
