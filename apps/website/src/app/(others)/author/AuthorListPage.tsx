import { getPublicAuthors } from "@/lib/data/authors";
import { checkPage } from "@/lib/paged";
import AuthorListClient from "./AuthorListClient";

const AUTHORS_PAGE_SIZE = 20;

export default async function AuthorListPage({ page = 1 }: { page?: number }) {
  const { data, pagination } = await getPublicAuthors({
    page,
    limit: AUTHORS_PAGE_SIZE,
    skip: (page - 1) * AUTHORS_PAGE_SIZE,
  });
  checkPage(page, pagination.totalPages, "/author");
  return <AuthorListClient authors={data} pagination={pagination} />;
}
