import { isSectionId } from "../urls";
import { TAKEN_ADDRESSES } from "../lessons/pages";
import type { SyllabusTopic } from "../types";
import type { Finding } from "./findings";
import type { TopicPlan } from "./plan";

/** Check a parsed plan against the edition and any addresses already published. */
export function checkPlan(plan: TopicPlan, topic: Pick<SyllabusTopic, "id" | "points">, previous?: TopicPlan): Finding[] {
  const findings: Finding[] = [];
  const problem = (field: string, message: string) => findings.push({ level: "problem", field, message });
  function unique(field: string, ids: string[], syllabus = false) {
    const seen = new Set<string>();
    for (const id of ids) {
      if (!syllabus && !isSectionId(id)) {
        problem(field, `Use single hyphens between words in ${id}.`);
      }
      if (seen.has(id)) problem(field, `Use ${id} only once in ${field}.`);
      seen.add(id);
    }
    return seen;
  }
  if (plan.topicId !== topic.id || !topic.points.length) problem("topicId", "Choose an AS topic with syllabus points.");
  const points = unique("points", plan.points.map((p) => p.id), true);
  for (const p of plan.points) {
    if (!topic.points.some((t) => t.id === p.id && t.summary === p.summary)) problem("points", `Copy ${p.id} from the edition without changing it.`);
  }
  for (const p of topic.points) {
    if (!points.has(p.id)) problem("points", `Include ${p.id} from the edition.`);
    if (!plan.sections.some((s) => s.points.includes(p.id))) problem("sections", `No section covers ${p.id}.`);
  }
  const sections = new Map(plan.sections.map((s) => [s.id, s]));
  const addresses = plan.sections.flatMap((s) => [s.id, ...s.parts.map((p) => p.id)]);
  for (const id of unique("sections", addresses)) {
    if (TAKEN_ADDRESSES.includes(id) || id.startsWith("check-")) problem("sections", `The address ${id} is already taken.`);
  }
  for (const section of plan.sections) {
    for (const id of unique("section points", section.points, true)) {
      if (!points.has(id)) problem("sections", `${section.id} names an unknown point, ${id}.`);
    }
    for (const part of section.parts) {
      // Flag lists and multiple tasks. The reviewer judges the actual idea.
      if (/[;\n]|[.!?]\s+\w|\b(?:and then|also|then calculate)\b/i.test(part.title)) {
        problem("sections", `Give ${part.id} one idea. Split separate tasks into separate parts.`);
      } else if (/\band\b|,/.test(part.title)) {
        findings.push({ level: "warning", field: "sections", message: `Check that ${part.id} teaches one idea.` });
      }
    }
  }
  for (const [point, evidence] of Object.entries(plan.evidence ?? {})) {
    if (!sections.get(evidence.section)?.points.includes(point)) problem("evidence", `Choose a section that covers ${point}.`);
  }
  const skills = unique("skills", plan.skills.map((s) => s.id));
  const misconceptions = unique("misconceptions", plan.misconceptions.map((m) => m.id));
  for (const skill of plan.skills) {
    if (!sections.has(skill.section)) problem("skills", `Choose a section for ${skill.id}.`);
    if (!Object.hasOwn(plan.reserves, skill.id)) problem("reserves", `Keep a question in reserve for ${skill.id}.`);
  }
  for (const skill of [...Object.keys(plan.reserves), ...Object.keys(plan.smaller ?? {})]) {
    if (!skills.has(skill)) problem("skills", `Unknown skill ${skill}.`);
  }
  for (const [skill, step] of Object.entries(plan.smaller ?? {})) {
    if (step.choices.filter((c) => c.right).length !== 1) problem("smaller", `Choose one right answer for ${skill}.`);
  }
  const refs = Object.values(plan.reserves);
  for (const [id, checks] of Object.entries(plan.checks)) {
    const section = sections.get(id);
    if (!section) problem("checks", `Unknown section ${id}.`);
    for (const check of checks) {
      refs.push(check.question);
      if (check.part && !section?.parts.some((p) => p.id === check.part)) problem("checks", `No part called ${check.part} in ${id}.`);
      if (!check.part && !check.after && !check.from) problem("checks", `Name a part or block for ${check.question}.`);
    }
  }
  unique("checks and reserves", refs);
  for (const old of previous?.sections ?? []) {
    const section = sections.get(old.id);
    if (!section) problem("sections", `Keep the published section ID ${old.id}.`);
    for (const part of old.parts) {
      if (!section?.parts.some((p) => p.id === part.id)) problem("sections", `Keep the published part ${part.id} in ${old.id}.`);
    }
  }
  for (const old of previous?.skills ?? []) {
    if (!skills.has(old.id)) problem("skills", `Keep the published skill ID ${old.id} for saved attempts.`);
  }
  for (const old of previous?.misconceptions ?? []) {
    if (!misconceptions.has(old.id)) problem("misconceptions", `Keep the published misconception ID ${old.id} for saved attempts.`);
  }
  return findings;
}
