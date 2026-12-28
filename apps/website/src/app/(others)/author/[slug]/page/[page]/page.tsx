import { pageNumber } from "@/lib/paged";
import AuthorPage, { authorMetadata } from "../../AuthorPage";

type Props = { params: Promise<{ slug: string; page: string }> };

export const revalidate = 300;
// Built when first asked for, then kept.
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: Props) {
  const { slug, page } = await params;
  return authorMetadata(slug, Number(page));
}

export default async function OlderArticles({ params }: Props) {
  const { slug, page } = await params;
  return <AuthorPage slug={slug} page={pageNumber(page, `/author/${slug}`)} />;
}
