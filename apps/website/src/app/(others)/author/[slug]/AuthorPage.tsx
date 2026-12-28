import { parseAuthorUserIdFromSlug } from "@/lib/authorSlug";
import { getPublicAuthorBlogs, getPublicAuthorByUserId } from "@/lib/data/authors";
import { checkPage } from "@/lib/paged";
import { pagedHref } from "@/lib/paged-href";
import { notFound } from "next/navigation";
import { cache } from "react";
import AuthorClient from "./AuthorClient";

const AUTHOR_BLOGS_PAGE_SIZE = 10;

const authorOf = cache(async (slug: string) => {
  const userId = parseAuthorUserIdFromSlug(slug);
  return userId ? getPublicAuthorByUserId(userId) : null;
});

export async function authorMetadata(slug: string, page = 1) {
  const author = await authorOf(slug);
  if (!author) return { title: "Author not found" };
  return {
    title: `${author.name} | r/alevel Authors`,
    description: author.bio ?? `Read articles by ${author.name} on r/alevel.`,
    alternates: { canonical: pagedHref(`/author/${author.slug}`, page) },
  };
}

export default async function AuthorPage({ slug, page = 1 }: { slug: string; page?: number }) {
  const author = await authorOf(slug);
  if (!author || author.slug !== slug) notFound();

  const { data: blogs, pagination } = await getPublicAuthorBlogs({
    ownerId: author.userId,
    page,
    limit: AUTHOR_BLOGS_PAGE_SIZE,
    skip: (page - 1) * AUTHOR_BLOGS_PAGE_SIZE,
  });
  checkPage(page, pagination.totalPages, `/author/${slug}`);

  return <AuthorClient author={author} blogs={blogs} pagination={pagination} />;
}
