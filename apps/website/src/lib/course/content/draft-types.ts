import type { Budget } from "./budget";
import type { BlindSolution, Body, Person } from "./types";

// AI drafting jobs. Client-safe.

export const MAX_QUESTIONS = 3;
/** A first draft and two corrections. After that a person takes over. */
export const MAX_TRIES = 3;
/** Drafting and checking each count as one step. */
export const STEPS_PER_TASK = MAX_TRIES * 2;
/** No new job while this many AI drafts wait for a reviewer. */
export const MAX_WAITING = 9;

export type Brief = {
  /** What a student should be able to do. */
  task: string;
  /** The mistake to teach against. */
  mistake: string;
  /** Pages or documents it may rely on. */
  source: string;
};

export type TaskState = "draft" | "check" | "done" | "held" | "cancelled";

export type DraftTask = {
  id: string;
  /** The question or section the draft becomes. */
  ref: string;
  /** For a question. */
  skill?: string;
  state: TaskState;
  tries: number;
  /**
   * Which run holds this task, until when, and what was set aside from the job's limit for the step
   * when it was handed out. A lease from before amounts were kept has none, and is counted at today's.
   */
  lease?: { run: string; until: Date; reserveMicros?: number } | null;
  /** The run that wrote it, which may never check it. */
  writer?: string;
  body?: Body;
  note?: string;
  source?: string;
  blind?: BlindSolution;
  /** What to fix, from the automatic checks or the checker. */
  feedback: string[];
  /** Every setback, oldest first. */
  log: { at: Date; message: string }[];
};

export type DraftJob = {
  _id: string;
  course: string;
  version: number;
  topicId: string;
  section: string;
  kind: "questions" | "notes";
  brief: Brief;
  /** Played from recorded drafts. No AI is used. */
  rehearsal: boolean;
  status: "running" | "finished" | "cancelled";
  steps: number;
  maxSteps: number;
  /** The spending limit and the cost of each step. Absent on jobs from before it existed. */
  budget?: Budget | null;
  tasks: DraftTask[];
  by: Person;
  at: Date;
  endedAt: Date | null;
};

export type DraftControl = { paused: boolean; pausedBy: string; reason: string };
