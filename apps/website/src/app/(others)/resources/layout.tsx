import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "A Level resources | r/alevel",
  description:
    "Find A Level revision notes, syllabuses, past papers, videos and worksheets by subject.",
};

export default function ResourceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
