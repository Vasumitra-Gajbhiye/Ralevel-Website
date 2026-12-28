"use client";

import { DocumentSkeleton } from "@/components/skeletons/community";
import dynamic from "next/dynamic";

export const BlockNoteEditor = dynamic(
  () => import("./BlockNoteEditor"),
  { ssr: false, loading: DocumentSkeleton },
);

export const BlockNoteViewer = dynamic(
  () => import("./BlockNoteViewer"),
  { ssr: false, loading: DocumentSkeleton },
);
