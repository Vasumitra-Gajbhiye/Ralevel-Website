import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StudyEvents } from "../track";

const posthog = vi.hoisted(() => ({ capture: vi.fn() }));
vi.mock("@/lib/analytics/browser", () => ({ default: posthog }));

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
    // Since Phase 7.5.6 the announcement also carries `meta`: see "what is recorded with every event".
    expect(fired).toEqual([
      {
        type: mod.TRACK_EVENT,
        detail: { event: "practice_answer_checked", props: checked("a", { course: "cambridge/physics/9702/2025-2027" }), meta: expect.any(Object) },
      },
    ]);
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
    lesson_read_changed: { course: "c", topic: "2.1", read: true },
    lesson_page_changed: { course: "c", topic: "2.1", page: "area-and-direction", done: true },
    review_due: { course: "c", id: "signed-area:2026-12-22", skill: "signed-area", due: "2026-12-22", available: true },
    practice_answer_classed: { course: "c", id: "2026-12-22:delayed:1a2b", skill: "signed-area", kind: "delayed", outcome: "right", hint: false, on: "2026-12-22" },
    mistake_cleared: { course: "c", id: "signed-area:2026-12-22", skill: "signed-area", missed: "2026-12-21", cleared: "2026-12-22", days: 1 },
    dashboard_suggestion_shown: { course: "c", id: "mistakes-1a", suggestion: "mistakes" },
    active_time: { course: "c", id: "lesson-1798000000", place: "lesson", seconds: 15, topic: "2.1" },
  };
  // Fields added to earlier events in Phase 7.5.6. They are recorded locally and are not reported by production.
  const added: { [E in keyof StudyEvents]?: Partial<StudyEvents[E]> } = {
    practice_set_started: { origin: "lesson", topic: "2.1", early: true, repeats: true },
    practice_answer_checked: { set: "s", skill: "signed-area", topic: "2.1", fresh: true },
    practice_set_completed: { questions: 5, skipped: 1, withdrawn: 0 },
  };
  const FORBIDDEN = ["answer", "answers", "text", "choice", "unit", "draft", "typed", "response", "input", "name", "email", "userId", "user", "account", "note", "misconception", "correct"];

  it("has a sample for every event", () => {
    expect(Object.keys(samples).sort()).toEqual(
      [
        "active_time",
        "dashboard_suggestion_followed",
        "dashboard_suggestion_shown",
        "dashboard_suggestion_skipped",
        "lesson_opened",
        "lesson_page_changed",
        "lesson_read_changed",
        "lesson_view_switched",
        "mistake_cleared",
        "practice_answer_checked",
        "practice_answer_classed",
        "practice_feedback_opened",
        "practice_set_completed",
        "practice_set_started",
        "review_check_opened",
        "review_due",
      ].sort(),
    );
  });

  it("has no answer, typed text, name or email in any payload", () => {
    for (const [event, props] of Object.entries(samples)) {
      for (const key of Object.keys({ ...props, ...added[event as keyof StudyEvents] })) expect(FORBIDDEN, `${event}.${key}`).not.toContain(key);
    }
  });

  it("carries only identifiers and coarse outcomes, never free text", () => {
    for (const [event, props] of Object.entries(samples)) {
      for (const [key, value] of Object.entries({ ...props, ...added[event as keyof StudyEvents] })) {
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

  it("is recorded locally in full, with the fields added in Phase 7.5.6", () => {
    for (const [event, extra] of Object.entries(added)) {
      const props = { ...samples[event as keyof StudyEvents], ...extra, id: `more-${event}` };
      mod.track(event as keyof StudyEvents, props as never);
      expect((fired.at(-1)!.detail as { props: unknown }).props).toEqual(props);
    }
  });
});

describe("what production reports", () => {
  let live: Track;
  beforeEach(async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    live = await import("../track");
  });

  // The provider gets what it got before this contract. Anything more waits for the owner's decision.
  it("is the earlier events, with the earlier fields, and nothing added", () => {
    live.track("practice_answer_checked", { ...checked("a"), course: "c", set: "s", skill: "signed-area", topic: "2.1", fresh: true });
    live.track("practice_set_started", { id: "s", source: "topic", questions: 5, origin: "lesson", topic: "2.1", early: true, repeats: true });
    live.track("practice_set_completed", { id: "s", source: "topic", answered: 4, questions: 5, skipped: 1, withdrawn: 0 });
    expect(posthog.capture.mock.calls).toEqual([
      ["practice_answer_checked", { ...checked("a"), course: "c" }],
      ["practice_set_started", { id: "s", source: "topic", questions: 5 }],
      ["practice_set_completed", { id: "s", source: "topic", answered: 4 }],
    ]);
  });

  it("is none of the new events", () => {
    live.track("lesson_read_changed", { topic: "2.1", read: true });
    live.track("review_due", { id: "signed-area:2026-12-22", skill: "signed-area", due: "2026-12-22", available: true });
    live.track("practice_answer_classed", { id: "x", skill: "signed-area", kind: "delayed", outcome: "right", hint: false, on: "2026-12-22" });
    live.track("mistake_cleared", { id: "y", skill: "signed-area", missed: "2026-12-21", cleared: "2026-12-22", days: 1 });
    live.track("dashboard_suggestion_shown", { id: "z", suggestion: "mistakes" });
    live.track("active_time", { id: "lesson-1", place: "lesson", seconds: 15 });
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(fired).toEqual([]);
  });

  it("carries no visit, participant code, class or day", () => {
    live.track("lesson_opened", { course: "c", topic: "2.1", view: "full" });
    const [, props] = posthog.capture.mock.calls[0];
    expect(Object.keys(props).sort()).toEqual(["course", "topic", "view"]);
    expect(live.recorded()).toEqual([]);
  });
});

describe("what is recorded with every event", () => {
  type Detail = { event: string; props: Record<string, unknown>; meta: import("../track").EventMeta };
  const details = () => fired.map((f) => f.detail as Detail);
  /** A browser with storage, as a rehearsal participant's has. */
  function browser({ profile, clock }: { profile?: string; clock?: number } = {}) {
    const session = new Map<string, string>();
    const local = new Map<string, string>(profile ? [["ralevel.rehearsalProfile", profile]] : []);
    const store = (data: Map<string, string>) => ({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    vi.stubGlobal("sessionStorage", store(session));
    vi.stubGlobal("localStorage", store(local));
    vi.stubGlobal("document", { cookie: clock ? `ralevel_test_days=${clock}` : "" });
    return { session, local };
  }
  const reload = async () => {
    vi.resetModules();
    mod = await import("../track");
  };

  it("has an ID, a visit, a class, a day and a time, and no name for anyone", () => {
    browser();
    mod.track("lesson_opened", { course: "c", topic: "2.1", view: "full" });
    const [{ meta }] = details();
    expect(Object.keys(meta).sort()).toEqual(["at", "day", "id", "stream", "visit", "who"]);
    expect(meta.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(meta.who).toBe("guest");
    expect(meta.stream).toBe("qa");
    expect(mod.recorded()).toHaveLength(1);
  });

  it("keeps no string long enough to be a sentence or an address, only a short code of it", () => {
    browser();
    const address = "check:cambridge/physics/9702/2025-2027/2.1#motion-graphs/p21-robot";
    mod.track("practice_answer_checked", { ...checked("sub-long"), course: "cambridge/physics/9702/2025-2027", set: address });
    mod.track("practice_answer_checked", { ...checked("sub-long-2"), set: address });
    const [first, second] = details();
    expect(String(first.props.set).length).toBeLessThanOrEqual(mod.MAX_FIELD);
    expect(first.props.set).toMatch(/^~[a-z0-9]+$/);
    expect(JSON.stringify(first)).not.toContain("robot");
    // The same long value always becomes the same code, so two answers in one place still group.
    expect(second.props.set).toBe(first.props.set);
    // An identifier of ordinary length is kept as it is.
    expect(first.props.course).toBe("cambridge/physics/9702/2025-2027");
  });

  it("says whether anyone was signed in, and never who", () => {
    browser();
    mod.setTrackWho("account");
    mod.track("lesson_read_changed", { topic: "2.1", read: true });
    expect(details()[0].meta.who).toBe("account");
    expect(JSON.stringify(details()[0])).not.toMatch(/user_|@|clerk/);
  });

  it("gives the same event ID to the same answer after a reload, so it is counted once", async () => {
    browser();
    mod.track("practice_answer_checked", checked("sub-1", { course: "c" }));
    await reload();
    mod.track("practice_answer_checked", checked("sub-1", { course: "c" }));
    const [a, b] = details();
    expect(a.meta.id).toBe(b.meta.id);
    expect(a.meta.id).toBe("practice_answer_checked:c:sub-1");
    // Another tab has its own visit, and still the same ID.
    browser();
    await reload();
    mod.track("practice_answer_checked", checked("sub-1", { course: "c" }));
    expect(details()[2].meta.id).toBe(a.meta.id);
    expect(details()[2].meta.visit).not.toBe(a.meta.visit);
  });

  it("gives different happenings different IDs, across a reload too", async () => {
    browser();
    mod.track("dashboard_suggestion_skipped", { suggestion: "cards" });
    mod.track("dashboard_suggestion_skipped", { suggestion: "cards" });
    await reload();
    mod.track("dashboard_suggestion_skipped", { suggestion: "cards" });
    expect(new Set(details().map((d) => d.meta.id)).size).toBe(3);
    expect(new Set(details().map((d) => d.meta.visit)).size).toBe(1);
  });

  it("counts a lesson opened again in the same visit as one opening", async () => {
    browser();
    mod.track("lesson_opened", { topic: "2.1", view: "full" });
    await reload();
    mod.track("lesson_opened", { topic: "2.1", view: "full" });
    mod.track("lesson_opened", { topic: "2.1", view: "quick" });
    const ids = details().map((d) => d.meta.id);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it("counts a suggestion shown once in a visit, and again in the next", async () => {
    const { session } = browser();
    mod.track("dashboard_suggestion_shown", { id: "mistakes-1a", suggestion: "mistakes" });
    await reload();
    mod.track("dashboard_suggestion_shown", { id: "mistakes-1a", suggestion: "mistakes" });
    session.clear();
    await reload();
    mod.track("dashboard_suggestion_shown", { id: "mistakes-1a", suggestion: "mistakes" });
    const ids = details().map((d) => d.meta.id);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  // From the independent audit of Phase 7.5: the second showing was dropped, because repeats were judged before the visit was known.
  it("counts a suggestion shown again after half an hour away in the same tab, with no reload", () => {
    browser();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T10:00:00Z"));
    const show = () => mod.track("dashboard_suggestion_shown", { id: "mistakes-1a", suggestion: "mistakes" });
    show();
    show();
    vi.setSystemTime(new Date("2026-12-22T10:10:00Z"));
    show();
    vi.setSystemTime(new Date("2026-12-22T11:00:00Z"));
    show();
    show();
    vi.useRealTimers();
    const shown = details();
    expect(shown).toHaveLength(2);
    expect(shown[1].meta.visit).not.toBe(shown[0].meta.visit);
    expect(shown[1].meta.id).not.toBe(shown[0].meta.id);
  });

  it("keeps a long string out of the event ID too, and still tells two long strings apart", () => {
    browser();
    const long = (name: string) => `check:cambridge/physics/9702/2025-2027/2.1#motion-graphs/${name}`;
    mod.track("practice_answer_checked", checked(long("p21-robot")));
    mod.track("practice_answer_checked", checked(long("p21-drone")));
    mod.track("practice_answer_checked", checked(long("p21-robot")));
    mod.track("dashboard_suggestion_shown", { id: long("p21-robot"), suggestion: "mistakes" });
    mod.track("lesson_opened", { topic: long("topic"), view: "full" });
    const all = details();
    // The repeat of the first is still one event.
    expect(all).toHaveLength(4);
    for (const d of all) {
      expect(JSON.stringify(d)).not.toMatch(/robot|drone|motion-graphs/);
      for (const piece of d.meta.id.split(":")) expect(piece.length).toBeLessThanOrEqual(mod.MAX_FIELD);
    }
    expect(all[0].meta.id).not.toBe(all[1].meta.id);
    // An ordinary identifier is still written as it is.
    mod.track("practice_answer_checked", checked("sub-1", { course: "cambridge/physics/9702/2025-2027" }));
    expect(details().at(-1)!.meta.id).toBe("practice_answer_checked:cambridge/physics/9702/2025-2027:sub-1");
  });

  it("starts a new visit after half an hour away", () => {
    browser();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T10:00:00Z"));
    mod.track("lesson_read_changed", { topic: "2.1", read: true });
    vi.setSystemTime(new Date("2026-12-22T10:29:00Z"));
    mod.track("lesson_read_changed", { topic: "2.1", read: false });
    vi.setSystemTime(new Date("2026-12-22T11:00:00Z"));
    mod.track("lesson_read_changed", { topic: "2.1", read: true });
    vi.useRealTimers();
    const [a, b, c] = details().map((d) => d.meta.visit);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });

  it("puts a participant in the cohort stream only with a code and the real clock", async () => {
    browser({ profile: "ABCD-2345" });
    mod.track("lesson_read_changed", { topic: "2.1", read: true });
    expect(details().at(-1)!.meta).toMatchObject({ cohort: "ABCD-2345", stream: "cohort" });
    // A scripted clock proves scheduling, never that anyone came back.
    browser({ profile: "ABCD-2345", clock: 1 });
    mod.track("lesson_read_changed", { topic: "2.1", read: false });
    expect(details().at(-1)!.meta).toMatchObject({ cohort: "ABCD-2345", stream: "qa" });
    const days = details().map((d) => d.meta.day);
    expect(days[1] > days[0]).toBe(true);
    // No code, or something that isn't one: staff trying things.
    browser({ profile: "someone@example.com" });
    mod.track("lesson_read_changed", { topic: "2.2", read: true });
    expect(details().at(-1)!.meta.stream).toBe("qa");
    expect(details().at(-1)!.meta).not.toHaveProperty("cohort");
  });

  describe("a rehearsal's own record", () => {
    it("is kept in this browser only in a rehearsal build, once for each event ID", async () => {
      const { local } = browser({ profile: "ABCD-2345" });
      mod.track("practice_answer_checked", checked("sub-1"));
      expect(local.has(mod.JOURNAL_KEY)).toBe(false);
      vi.stubEnv("NEXT_PUBLIC_PILOT_REHEARSAL", "1");
      await reload();
      mod.track("practice_answer_checked", checked("sub-1"));
      mod.track("practice_answer_checked", checked("sub-2"));
      await reload();
      // The same answer again after a reload, and from another tab.
      mod.track("practice_answer_checked", checked("sub-1"));
      expect(mod.readJournal().map((e) => e.meta.id)).toEqual(["practice_answer_checked:sub-1", "practice_answer_checked:sub-2"]);
      expect(posthog.capture).not.toHaveBeenCalled();
    });

    it("is never written by a production build", async () => {
      const { local } = browser({ profile: "ABCD-2345" });
      vi.stubEnv("NEXT_PUBLIC_PILOT_REHEARSAL", "1");
      vi.stubEnv("NODE_ENV", "production");
      await reload();
      mod.track("practice_answer_checked", checked("sub-1"));
      expect(local.has(mod.JOURNAL_KEY)).toBe(false);
    });

    it("reads as empty from storage that is missing or broken", () => {
      const { local } = browser();
      expect(mod.readJournal()).toEqual([]);
      local.set(mod.JOURNAL_KEY, "{not json");
      expect(mod.readJournal()).toEqual([]);
      local.set(mod.JOURNAL_KEY, JSON.stringify([{ nonsense: true }, null]));
      expect(mod.readJournal()).toEqual([]);
    });

    it("loses the record, and never the event, when the browser refuses to store", () => {
      vi.stubEnv("NEXT_PUBLIC_PILOT_REHEARSAL", "1");
      vi.stubGlobal("localStorage", {
        getItem: () => null,
        setItem: () => {
          throw new DOMException("full", "QuotaExceededError");
        },
      });
      expect(() => mod.track("practice_answer_checked", checked("sub-9"))).not.toThrow();
      expect(fired).toHaveLength(1);
    });
  });
});
