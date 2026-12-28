import AuthorPage, { authorMetadata } from "./AuthorPage";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;
// Built when first asked for, then kept.
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: Props) {
  return authorMetadata((await params).slug);
}

export default async function Author({ params }: Props) {
  return <AuthorPage slug={(await params).slug} />;
}
