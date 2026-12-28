import getBlogs from "@/controller/blogController";
import { checkPage } from "@/lib/paged";
import BlogsClient from "./BlogsClient";

export default async function BlogsPage({ page = 1 }: { page?: number }) {
  const result = await getBlogs({ page, limit: 50 });
  checkPage(page, result.pagination.totalPages, "/blogs");
  return <BlogsClient data={result.data} pagination={result.pagination} />;
}
