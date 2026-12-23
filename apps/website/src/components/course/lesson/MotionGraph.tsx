"use client";

import type { GraphPrediction, MotionGraph as Graph } from "@/lib/course/lessons/types";
import dynamic from "next/dynamic";
import { Component, type ComponentProps, type ReactNode } from "react";

// Drawn on the server, then loaded as its own file so other lessons don't
// carry it.
const Explorer = dynamic(() => import("./MotionGraphExplorer"));

/** Keeps the rest of the lesson readable if the graph can't load. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p role="status" className="my-8 rounded-2xl border border-slate-200 p-5 text-slate-700">
        The graph couldn’t load. Refresh to try again, or carry on. The worked example below uses the same ideas.
      </p>
    );
  }
}

export default function MotionGraph(props: { graph: Graph; prediction: GraphPrediction } & Pick<ComponentProps<typeof Explorer>, "next" | "working">) {
  return (
    <Boundary>
      <Explorer {...props} />
    </Boundary>
  );
}
