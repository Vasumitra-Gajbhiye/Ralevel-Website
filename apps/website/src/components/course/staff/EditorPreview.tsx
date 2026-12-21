"use client";

import type { Body, QuestionBody, SectionBody } from "@/lib/course/content/types";
import { Component, useMemo, type ReactNode } from "react";
import { QuestionView, SectionView } from "./BodyView";
import { cleanBody, previewGap } from "./editor-model";

const quiet = "rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600";

/** Catches anything a half-written body can't be drawn with, and tries again when the text changes. */
export class Safe extends Component<
  { children: ReactNode; resetKey: string; message?: string },
  { failed: boolean; key: string }
> {
  state = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(props: { resetKey: string }, state: { key: string }) {
    return props.resetKey !== state.key ? { failed: false, key: props.resetKey } : null;
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <p className={quiet}>{this.props.message ?? "This can’t be shown yet. Finish the fields you are on and it will appear."}</p>;
  }
}

/** What a student would get from the text as it is now, saved or not. */
export default function EditorPreview({ body, id, mixUps, stale }: { body: Body; id: string; mixUps: Record<string, string>; stale: boolean }) {
  const clean = useMemo(() => cleanBody(body), [body]);
  const key = useMemo(() => JSON.stringify(clean), [clean]);
  const gap = previewGap(clean);
  return (
    <div aria-busy={stale} className={stale ? "opacity-70 motion-safe:transition-opacity" : ""}>
      {gap ? (
        <p className={quiet}>{gap} to see it.</p>
      ) : (
        <Safe resetKey={key}>
          {"blocks" in clean ? <SectionView id={id} body={clean as SectionBody} /> : <QuestionView body={clean as QuestionBody} mixUps={mixUps} />}
        </Safe>
      )}
    </div>
  );
}
