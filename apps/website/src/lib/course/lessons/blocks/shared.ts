import { z } from "zod";
import type { Field } from "../../content/diff";
import { T_MAX, V_MAX } from "../../motion-graph";

export const text = (max: number) => z.string().trim().min(1).max(max);
export const id = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/, "Use lowercase letters, numbers and hyphens");
export const finiteNumber = z.number().finite();

export const graph = z.object({ start: finiteNumber, end: finiteNumber, duration: finiteNumber }).strict();
export const step = z.object({ title: text(200), md: text(4000) }).strict();
export const steps = z.array(step).min(1).max(12);

export type Step = z.infer<typeof step>;
export type MotionGraph = z.infer<typeof graph>;

export const stepFields = (key: string, label: string, steps: readonly Step[]): Field[] =>
  steps.map((step, i) => ({ key: `${key}.${i}`, label: `${label}, step ${i + 1}`, md: `**${step.title}**\n\n${step.md}` }));

export const graphText = (g: { start: number; end: number; duration: number }) => `${g.start} to ${g.end} m/s over ${g.duration} s`;

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" ? v : "");
export const finite = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** Numbers start empty, so a writer has to choose them. */
export const blankGraph = (): MotionGraph => ({}) as MotionGraph;

export const blankStep = () => ({ title: "", md: "" });

export const readSteps = (v: unknown) => {
  const list = Array.isArray(v) ? v.filter(isRecord).map((s) => ({ title: str(s.title), md: str(s.md) })) : [];
  return list.length ? list : [blankStep()];
};

export function graphOf(v: unknown): MotionGraph | undefined {
  if (!isRecord(v)) return undefined;
  const { start, end, duration } = v;
  return { start: finite(start), end: finite(end), duration: finite(duration) } as MotionGraph;
}

export const graphGap = (g: Partial<MotionGraph> | undefined, where: string): string | null => {
  if (!g) return null;
  const ok = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= max;
  if (!ok(g.start, V_MAX) || !ok(g.end, V_MAX) || !ok(g.duration, T_MAX) || (g.duration as number) <= 0) {
    return `Fill in the start, end and duration of ${where} (velocities up to ${V_MAX} m s⁻¹, time up to ${T_MAX} s)`;
  }
  return null;
};

/** The first few words of some text, for a card heading. Markdown and maths are trimmed to plain words. */
export function firstWords(text: string, count = 6) {
  const plain = text.replace(/\$+[^$]*\$+/g, " … ").replace(/[*_`#>\[\]()]/g, "").replace(/\s+/g, " ").trim();
  const words = plain.split(" ").filter(Boolean);
  return words.length > count ? `${words.slice(0, count).join(" ")}…` : words.join(" ");
}
