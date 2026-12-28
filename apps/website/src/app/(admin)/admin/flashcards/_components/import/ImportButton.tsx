"use client";

import { CenteredSpinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { Subject } from "./ImportDialog";

/** Loaded when it's first opened, since most visits never import. */
export const LazyImportDialog = dynamic(() => import("./ImportDialog"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-50 bg-black/80">
      <CenteredSpinner label="Opening the import" className="h-full" />
    </div>
  ),
});

export default function ImportButton({ subjects }: { subjects: Subject[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload /> Import
      </Button>
      {open && <LazyImportDialog subjects={subjects} onClose={() => setOpen(false)} />}
    </>
  );
}
