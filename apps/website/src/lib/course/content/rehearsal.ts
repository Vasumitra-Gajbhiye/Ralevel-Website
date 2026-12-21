import "server-only";

// Plays a drafting job from recorded work, through the same steps, checks and
// limits as a real one. It uses no AI and costs nothing.

import { handInDraft, handInSolution, newRunId, takeWork } from "./drafts";
import { NOTES_RECORDING, QUESTION_RECORDINGS, RECORDED_SOURCE } from "./recordings";
import type { SectionBody } from "./types";

/** Runs every rehearsal task until nothing is left, with one run drafting and another checking. */
export async function rehearse() {
  const [writer, checker] = [newRunId(), newRunId()];
  const drafted = new Map<string, number>();
  // Each pass drafts or checks one task. The job's own limits end it long before this does.
  for (let pass = 0; pass < 60; pass++) {
    const check = await takeWork(checker, { rehearsal: true, only: "check" });
    if (check.work === "check") {
      const { jobId, taskId } = check;
      const known = Object.values(QUESTION_RECORDINGS).find((r) => r.drafts.some((d) => d.prompt === check.prompt));
      const solved = (known ?? NOTES_RECORDING).solved;
      await handInSolution({ run: checker, jobId, taskId, mistakes: [], concerns: [], ...solved });
      continue;
    }
    const work = await takeWork(writer, { rehearsal: true, only: "draft" });
    if (work.work !== "draft") return;
    const { jobId, taskId } = work;
    const skill = work.skill as { id: string } | undefined;
    const recording = skill && QUESTION_RECORDINGS[skill.id];
    const key = `${jobId}/${taskId}`;
    const turn = drafted.get(key) ?? 0;
    drafted.set(key, turn + 1);
    const body = recording
      ? recording.drafts[Math.min(turn, recording.drafts.length - 1)]
      : NOTES_RECORDING.draft((work.section as { notes: SectionBody }).notes);
    await handInDraft({
      run: writer,
      jobId,
      taskId,
      body: body as unknown as Record<string, unknown>,
      note: (recording ?? NOTES_RECORDING).note,
      source: RECORDED_SOURCE,
    });
  }
}
