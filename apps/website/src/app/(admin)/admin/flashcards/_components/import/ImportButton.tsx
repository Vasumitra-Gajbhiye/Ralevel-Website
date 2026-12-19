"use client";

import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { Subject } from "./ImportDialog";

/** Loaded when it's first opened, since most visits never import. */
export const LazyImportDialog = dynamic(() => import("./ImportDialog"), {
  ssr: false,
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
