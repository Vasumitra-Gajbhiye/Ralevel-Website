"use client";

import { Skeleton } from "@/components/ui/skeleton";
import type { FigureRef } from "@/lib/course/content/figure";
import { courseSettings } from "@/lib/course/settings";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

type Picture = { svg: string; desc: string };

export function Drawing({ svg, desc }: Picture) {
  const prefix = useId().replace(/[^a-z0-9]/gi, "") + "-";
  // Clip IDs are local to a drawing, even if the same picture occurs twice.
  const html = svg.replaceAll(' id="', ' id="' + prefix).replaceAll('clip-path="url(#', 'clip-path="url(#' + prefix);
  return (
    <span role="img" aria-label={desc} className="my-3 block w-full max-w-[40rem] bg-white">
      <span aria-hidden className="block [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: html }} />
    </span>
  );
}

/** Spans, because a figure can sit inside a paragraph. */
const Waiting = () => (
  <span role="status" className="my-3 block w-full max-w-[40rem]">
    <span className="sr-only">Loading figure…</span>
    <Skeleton as="span" className="block aspect-[5/3] motion-safe:animate-pulse" />
  </span>
);

export default function Picture({ picture: { id, revision }, use = "question" }: { picture: FigureRef; use?: "notes" | "question" }) {
  const staff = usePathname()?.startsWith("/admin/") ?? false;
  const key = JSON.stringify({ id, revision, use, course: courseSettings.key });
  const [state, setState] = useState<{ key: string; staff: boolean; data?: Picture }>();
  useEffect(() => {
    const controller = new AbortController();
    const path = staff ? "/api/admin/courses/figure" : "/api/courses/figure?" + new URLSearchParams({ id, revision: String(revision), use });
    fetch(path, {
      signal: controller.signal, cache: "no-store",
      ...(staff && { method: "POST", headers: { "Content-Type": "application/json" }, body: key }),
    }).then(async (res) => res.ok ? res.json() : null).then((data) => {
      if (!controller.signal.aborted) setState({ key, staff, data });
    }).catch(() => { if (!controller.signal.aborted) setState({ key, staff }); });
    return () => controller.abort();
  }, [id, revision, use, key, staff]);
  if (!state || state.key !== key || state.staff !== staff) return <Waiting />;
  return state.data?.svg ? <Drawing {...state.data} /> : <span role="status">Figure unavailable</span>;
}
