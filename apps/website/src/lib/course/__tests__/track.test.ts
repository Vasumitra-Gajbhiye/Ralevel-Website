import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StudyEvents } from "../track";

const posthog = vi.hoisted(() => ({ capture: vi.fn() }));
vi.mock("posthog-js", () => ({ default: posthog }));

type Track = typeof import("../track");
let mod: Track;
let fired: { type: string; detail: unknown }[];

beforeEach(async () => {
  // Each test counts from a page that was just opened.
  vi.resetModules();
  posthog.capture.mockReset();
  fired = [];
  vi.stubGlobal("window", { dispatchEvent: (e: CustomEvent) => void fired.push({ type: e.type, detail: e.detail }) });
  vi.stubEnv("NODE_ENV", "development");
  mod = await import("../track");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const checked = (id: string, extra: Partial<StudyEvents["practice_answer_checked"]> = {}): StudyEvents["practice_answer_checked"] => ({
  id,
  source: "set",
  outcome: "right",
  hint: false,
  extra: false,
  ...extra,
});

describe("in development", () => {
  it("announces the event on the window and never reports", () => {
    mod.track("practice_answer_checked", checked("a", { course: "cambridge/physics/9702/2025-2027" }));
    expect(fired).toEqual([{ type: mod.TRACK_EVENT, detail: { event: "practice_answer_checked", props: checked("a", { course: "cambridge/physics/9702/2025-2027" }) } }]);
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("never reports, whatever the event", () => {
    mod.track("lesson_opened", { topic: "2.1", view: "full" });
    mod.track("dashboard_suggestion_followed", { suggestion: "mistakes" });
    mod.track("review_check_opened", { id: "r", ideas: 2 });
    expect(fired).toHaveLength(3);
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("does not need a window to be present", () => {
    vi.stubGlobal("window", undefined);
    expect(() => mod.track("lesson_opened", { topic: "2.1", view: "full" })).not.toThrow();
    expect(posthog.capture).not.toHaveBeenCalled();
  });
});

describe("in production", () => {
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    mod = await import("../track");
  });

  it("reports the event once, with its properties, and announces nothing", () => {
    mod.track("practice_answer_checked", checked("a"));
    expect(posthog.capture).toHaveBeenCalledTimes(1);
    expect(posthog.capture).toHaveBeenCalledWith("practice_answer_checked", checked("a"));
    expect(fired).toEqual([]);
  });

  it("does not throw when reporting fails", () => {
    posthog.capture.mockImplementationOnce(() => {
      throw new Error("blocked by an extension");
    });
    expect(() => mod.track("lesson_opened", { topic: "2.1", view: "quick" })).not.toThrow();
  });
});

describe("repeats", () => {
  it("count once for the same event and id, in development", () => {
    mod.track("practice_answer_checked", checked("a"));
    mod.track("practice_answer_checked", checked("a"));
    mod.track("practice_answer_checked", checked("a", { outcome: "wrong" }));
    expect(fired).toHaveLength(1);
  });

  it("count once for the same event and id, in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const live = await import("../track");
    live.track("practice_set_completed", { id: "set-1", source: "topic", answered: 5 });
    live.track("practice_set_completed", { id: "set-1", source: "topic", answered: 5 });
    expect(posthog.capture).toHaveBeenCalledTimes(1);
  });

  it("are different for a different id or a different event", () => {
    mod.track("practice_answer_checked", checked("a"));
    mod.track("practice_answer_checked", checked("b"));
    mod.track("practice_set_started", { id: "a", source: "topic", questions: 5 });
    expect(fired).toHaveLength(3);
  });

  it("treat the parts of one feedback as different events", () => {
    mod.track("practice_feedback_opened", { id: "a", part: "solution" });
    mod.track("practice_feedback_opened", { id: "a", part: "explanation" });
    mod.track("practice_feedback_opened", { id: "a", part: "solution" });
    mod.track("practice_feedback_opened", { id: "a", part: "explanation" });
    expect(fired.map((f) => (f.detail as { props: { part: string } }).props.part)).toEqual(["solution", "explanation"]);
  });

  it("are not dropped for an event with no id", () => {
    mod.track("lesson_opened", { topic: "2.1", view: "full" });
    mod.track("lesson_opened", { topic: "2.1", view: "full" });
    mod.track("dashboard_suggestion_skipped", { suggestion: "cards" });
    mod.track("dashboard_suggestion_skipped", { suggestion: "cards" });
    expect(fired).toHaveLength(4);
  });

  it("are counted again on a page opened afresh", async () => {
    mod.track("practice_answer_checked", checked("a"));
    vi.resetModules();
    const again = await import("../track");
    again.track("practice_answer_checked", checked("a"));
    expect(fired).toHaveLength(2);
  });
});

describe("what an event may carry", () => {
  /** One sample of every event, with every field filled in. */
  const samples: { [E in keyof StudyEvents]: StudyEvents[E] } = {
    lesson_opened: { course: "c", topic: "2.1", view: "full" },
    lesson_view_switched: { course: "c", topic: "2.1", view: "quick" },
    practice_set_started: { course: "c", id: "s", source: "review", questions: 3 },
    practice_answer_checked: { course: "c", id: "s", source: "lesson", outcome: "wrong", hint: true, extra: true },
    practice_feedback_opened: { course: "c", id: "s", part: "solution" },
    practice_set_completed: { course: "c", id: "s", source: "topic", answered: 5 },
    review_check_opened: { course: "c", id: "s", ideas: 2 },
    dashboard_suggestion_followed: { course: "c", suggestion: "mistakes" },
    dashboard_suggestion_skipped: { course: "c", suggestion: "cards" },
  };
  const FORBIDDEN = ["answer", "answers", "text", "choice", "unit", "draft", "typed", "response", "input", "name", "email", "userId", "user", "account", "note", "misconception", "correct"];

  it("has a sample for every event", () => {
    expect(Object.keys(samples).sort()).toEqual(
      ["dashboard_suggestion_followed", "dashboard_suggestion_skipped", "lesson_opened", "lesson_view_switched", "practice_answer_checked", "practice_feedback_opened", "practice_set_completed", "practice_set_started", "review_check_opened"].sort(),
    );
  });

  it("has no answer, typed text, name or email in any payload", () => {
    for (const [event, props] of Object.entries(samples)) {
      for (const key of Object.keys(props)) expect(FORBIDDEN, `${event}.${key}`).not.toContain(key);
    }
  });

  it("carries only identifiers and coarse outcomes, never free text", () => {
    for (const [event, props] of Object.entries(samples)) {
      for (const [key, value] of Object.entries(props)) {
        expect(["string", "number", "boolean"], `${event}.${key}`).toContain(typeof value);
        if (typeof value === "string") expect(value.length, `${event}.${key}`).toBeLessThanOrEqual(40);
      }
    }
    expect(samples.practice_answer_checked.outcome).toMatch(/^(right|wrong)$/);
  });

  it("is sent as given, with nothing added", () => {
    for (const [event, props] of Object.entries(samples)) mod.track(event as keyof StudyEvents, props as never);
    expect(fired.map((f) => (f.detail as { props: unknown }).props)).toEqual(Object.values(samples));
  });

  it("refuses an answer field in the types", () => {
    // @ts-expect-error The answer a student gave is not part of any event.
    const bad: StudyEvents["practice_answer_checked"] = { ...checked("a"), answer: "5 m/s" };
    expect(bad).toBeDefined();
    // @ts-expect-error Neither is an email.
    const worse: StudyEvents["lesson_opened"] = { topic: "2.1", view: "full", email: "a@b.c" };
    expect(worse).toBeDefined();
  });
});
