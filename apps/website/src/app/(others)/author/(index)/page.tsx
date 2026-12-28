import AuthorListPage from "../AuthorListPage";

export const metadata = { alternates: { canonical: "/author" } };
export const revalidate = 300;

export default function Authors() {
  return <AuthorListPage />;
}
