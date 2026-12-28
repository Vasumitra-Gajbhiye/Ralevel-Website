import { pageNumber } from "@/lib/paged";
import { pagedHref } from "@/lib/paged-href";
import BlogsPage from "../../BlogsPage";

type Props = { params: Promise<{ page: string }> };

export const revalidate = 300;
// Built when first asked for, then kept.
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: Props) {
  const page = Number((await params).page);
  return { title: `Blogs, page ${page} | r/alevel`, alternates: { canonical: pagedHref("/blogs", page) } };
}

export default async function OlderBlogs({ params }: Props) {
  return <BlogsPage page={pageNumber((await params).page, "/blogs")} />;
}
