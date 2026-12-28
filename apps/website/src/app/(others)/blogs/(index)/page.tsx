import BlogsPage from "../BlogsPage";

export const metadata = { alternates: { canonical: "/blogs" } };
export const revalidate = 300;

export default function Blogs() {
  return <BlogsPage />;
}
