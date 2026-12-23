// Phase 7.5.5, audit A07, A12 and A13: what a guest is told about their work,
// the one next step after a set and on a later day, and what is offered when
// an idea has no new question left.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  owner: null as string | null,
  behind: false,
  notebook: null as unknown,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/components/study/StudyAccount", () => ({
  useStudy: () => ({ owner: env.owner, behind: env.behind, ready: true, synced: 0, sync: async () => true }),
}));
vi.mock("../useNotebook", () => ({
  useNotebook: () => ({ notebook: env.notebook, failed: false, stale: false, reload: async () => {} }),
}));

import GuestNote, { GUEST_NOTE } from "@/components/study/GuestNote";
import SubjectEvidence from "@/components/study/SubjectEvidence";
import type { Notebook, NotebookItem } from "@/lib/course/practice/notebook-types";
import { newSession, recordAttempt, type PracticeSession } from "@/lib/course/practice/session";
import type { Feedback } from "@/lib/course/practice/types";
import HomeNext, { HomeLines, homeLines, setTopic } from "@/components/study/HomeNext";
import { dueChecks, homeTasks, NO_TASK } from "@/lib/study-dashboard";
import Mistakes from "../Mistakes";
import PracticeResults from "../PracticeResults";
import Question from "../Question";

const COURSE = "cambridge/physics/9702/2025-2027";
const SENTENCE = "These answers stay in this browser. Sign in to save future work across devices.";
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .replace(/ ([.,:])/g, "$1")
    .trim();
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => text(m[1]));

const idea = (skill: string, title: string, over: Partial<NotebookItem> = {}): NotebookItem => ({
  skill,
  title,
  topicId: "2.1",
  section: { title: "Motion graphs", href: "/learn/x#motion-graphs" },
  status: "due",
  due: "2026-12-22",
  missedOn: "2026-12-21",
  more: true,
  explain: { title: `About ${title}`, href: `/learn/x#${skill}` },
  ...over,
});
const notebook = (items: NotebookItem[]): Notebook => ({ today: "2026-12-22", items, evidence: { answered: items.length, right: 0 } });
const sign = idea("acceleration-sign", "the sign of an acceleration", { mixUp: "took a negative acceleration to mean slowing down" });
const three = [idea("convert-units", "converting units"), idea("tangent", "tangents"), idea("measure-g", "measuring g")];

beforeEach(() => {
  env.owner = null;
  env.behind = false;
  env.notebook = null;
});

describe("what a guest is told about their work", () => {
  it("is one sentence, with a way to sign in", () => {
    const html = renderToStaticMarkup(createElement(GuestNote, { returnTo: "/practice" }));
    expect(text(html)).toBe(SENTENCE);
    expect(hrefs(html)).toEqual(["/sign-in?redirect_url=/practice"]);
    expect(`${GUEST_NOTE.stays} ${GUEST_NOTE.signIn} ${GUEST_NOTE.future}`).toBe(SENTENCE);
  });

  it("promises nothing about work already here: no moving, keeping or syncing it", () => {
    expect(SENTENCE).not.toMatch(/keep|all your devices|your work|sync|move|import|copy/i);
    expect(SENTENCE).toContain("future work");
  });

  it("is in the notebook for a guest, and not for an account", () => {
    env.notebook = notebook([sign]);
    expect(text(renderToStaticMarkup(createElement(Mistakes, { course: COURSE, explicitEdition: false })))).toContain(SENTENCE);
    env.owner = "user_a";
    const mine = text(renderToStaticMarkup(createElement(Mistakes, { course: COURSE, explicitEdition: false })));
    expect(mine).not.toContain(GUEST_NOTE.stays);
    expect(mine).toContain("Saved to your account. Only you can see this.");
    env.behind = true;
    expect(text(renderToStaticMarkup(createElement(Mistakes, { course: COURSE, explicitEdition: false })))).toContain(
      "Some answers are still only in this browser.",
    );
  });

  // The words before 7.5.5 promised that signing in keeps work "on all your devices", which a
  // student could read as moving what they had just done. Nothing a student sees may say it.
  it("is not contradicted anywhere a student reads", () => {
    const root = join(__dirname, "..", "..");
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return name === "__tests__" ? [] : files(path);
        return /\.tsx?$/.test(name) ? [path] : [];
      });
    const seen = [...files(join(root, "practice")), ...files(join(root, "study")), ...files(join(root, "course"))];
    expect(seen.length).toBeGreaterThan(40);
    for (const path of seen) {
      const source = readFileSync(path, "utf8");
      expect(source, path).not.toMatch(/all your devices/i);
      expect(source, path).not.toMatch(/Saved on this device/);
      expect(source, path).not.toMatch(/Sign in to keep/i);
    }
    // The pages that speak to a guest use the one sentence, not their own.
    for (const name of ["practice/Mistakes.tsx", "practice/PracticeResults.tsx", "practice/PracticeSetup.tsx"]) {
      expect(readFileSync(join(root, name), "utf8"), name).toContain("<GuestNote returnTo=");
    }
  });
});

describe("the notebook's one next step", () => {
  const render = (items: NotebookItem[]) => {
    env.notebook = notebook(items);
    const html = renderToStaticMarkup(createElement(Mistakes, { course: COURSE, explicitEdition: false }));
    const card = html.slice(html.indexOf('aria-label="What to do next"'), html.indexOf("</section>"));
    return { html, card, said: text(`<x ${card}`) };
  };

  it("names the first idea with its own reason, counts the rest, and says how many questions open", () => {
    const { card, said } = render([sign, ...three]);
    expect(said).toContain("Review the sign of an acceleration");
    expect(said).toContain("Yesterday, you took a negative acceleration to mean slowing down.");
    expect(said).toContain("3 other ideas due. One new question on each of the 4.");
    expect(said).toContain("Check 4 ideas");
    expect(said).toContain("Only this one");
    // The button opens exactly the four it names, and the quiet link opens the first alone.
    const [all, one] = hrefs(card);
    expect(new URL(all, "http://x").searchParams.get("review")).toBe("acceleration-sign,convert-units,tangent,measure-g");
    expect(new URL(one, "http://x").searchParams.get("review")).toBe("acceleration-sign");
    expect(said).not.toMatch(/each idea|ideas are ready/);
  });

  it("offers one question, and no batch, when one idea is due", () => {
    const { card, said } = render([sign, idea("later", "something later", { status: "later", due: "2026-12-23" })]);
    expect(said).toContain("Review the sign of an acceleration");
    expect(said).toContain("Try a new question");
    expect(said).not.toContain("other idea");
    expect(said).not.toContain("Only this one");
    expect(hrefs(card)).toHaveLength(1);
  });

  it("never counts an idea with no new question into the check", () => {
    const { card, said } = render([sign, three[0], idea("signed-area", "areas on velocity–time graphs", { status: "gap", more: false })]);
    expect(said).toContain("1 other idea due. One new question on each of the 2.");
    expect(said).toContain("Check 2 ideas");
    expect(new URL(hrefs(card)[0], "http://x").searchParams.get("review")).toBe("acceleration-sign,convert-units");
  });
});

describe("an idea with no new question left", () => {
  const gap = idea("signed-area", "areas on velocity–time graphs", { status: "gap", more: false });
  const render = () => {
    env.notebook = notebook([gap]);
    return renderToStaticMarkup(createElement(Mistakes, { course: COURSE, explicitEdition: false }));
  };

  it("points to the worked steps first, and offers a repeat that is named as one", () => {
    const html = render();
    const said = text(html);
    expect(said).toContain("No new question on areas on velocity–time graphs yet");
    expect(said).toContain("it stays open until there’s a new one");
    expect(said).toContain("Read “About areas on velocity–time graphs”");
    expect(said).toContain("Repeat a question");
    expect(said).toContain("can’t clear the idea");
    expect(hrefs(html)).toContain("/learn/x#signed-area");
    const repeat = hrefs(html).find((href) => href.includes("repeats=1"))!;
    const params = new URL(repeat, "http://x").searchParams;
    expect(params.get("review")).toBe("signed-area");
    expect(params.get("repeats")).toBe("1");
    expect(params.has("early")).toBe(false);
  });

  it("still shows as open, never as cleared or ready", () => {
    const html = render();
    expect(text(html)).toContain("No new question yet");
    expect(text(html)).toContain("To check again");
    expect(text(html)).not.toMatch(/Cleared|cleared everything|Ready /);
    // No link starts a check on it: the only practice address is the labelled repeat.
    for (const href of hrefs(html).filter((h) => h.startsWith("/practice/session"))) expect(href).toContain("repeats=1");
  });
});

describe("the line on the home page", () => {
  type Set = NonNullable<Parameters<typeof homeTasks>[0]["set"]>;
  const lines = (items: NotebookItem[], set?: Set | null, first?: string) =>
    homeLines(homeTasks({ set, mistakes: dueChecks(COURSE, notebook(items), "home") }, first), first);
  const render = (items: NotebookItem[], set?: Set | null, first?: string) =>
    renderToStaticMarkup(createElement(HomeLines, lines(items, set, first)));
  const half: Set = { href: "/practice/session?id=set1", topic: "2.1 Equations of motion", answered: 2, total: 5, question: 3 };

  it("says the same as the notebook, and opens what it says", () => {
    const html = render([sign, ...three]);
    expect(text(html)).toContain("Review the sign of an acceleration");
    expect(text(html)).toContain("3 other ideas due. One new question on each of the 4.");
    expect(new URL(hrefs(html)[0], "http://x").searchParams.get("review")).toBe("acceleration-sign,convert-units,tangent,measure-g");
    const one = render([sign]);
    expect(text(one)).toContain("Yesterday, you took a negative acceleration to mean slowing down.");
    expect(new URL(hrefs(one)[0], "http://x").searchParams.get("review")).toBe("acceleration-sign");
  });

  // Student-experience audit FLOW-04: Home left the set out, so a student who went there lost it.
  it("puts a set left part way first, with the question it opens on and the main count", () => {
    const html = render([], half);
    expect(text(html)).toBe("Resume question 3 of 5 Your practice set on 2.1 Equations of motion. You’ve answered 2 of 5.");
    expect(hrefs(html)).toEqual(["/practice/session?id=set1"]);
    expect(setTopic(["2.1"], { "2.1": "2.1 Equations of motion" })).toBe("2.1 Equations of motion");
    expect(setTopic(["2.1", "2.2"], {})).toBe("2 topics");
  });

  it("names and counts the check that is due beside the set, and opens exactly that", () => {
    const html = render([sign, ...three], half);
    expect(text(html)).toContain("Resume question 3 of 5");
    expect(text(html)).toContain("Also ready today: Review the sign of an acceleration · 3 other ideas due. One new question on each of the 4.");
    expect(hrefs(html)[0]).toBe("/practice/session?id=set1");
    expect(new URL(hrefs(html)[1], "http://x").searchParams.get("review")).toBe("acceleration-sign,convert-units,tangent,measure-g");
    expect(hrefs(html)).toHaveLength(2);
  });

  it("keeps what was shown first in its place when work arrives late", () => {
    // The check was on the screen, then a set arrived from another device.
    const shown = lines([sign]).main!;
    const late = lines([sign], half, shown.id);
    expect(late.main?.id).toBe(shown.id);
    expect(late.also.map((task) => task.kind)).toEqual(["set"]);
    expect(text(render([sign], half, shown.id))).toContain("Also waiting: Resume question 3 of 5");
    // Only the reading link was shown, so a check that arrives late goes under it.
    const under = lines([sign, ...three], null, NO_TASK);
    expect(under).toMatchObject({ main: null, recent: "first" });
    expect(under.also.map((task) => task.kind)).toEqual(["mistakes"]);
    // What was shown is gone, such as a set finished in another tab: the next task takes its place.
    expect(lines([sign], null, "set:/practice/session?id=set1").main?.kind).toBe("mistakes");
  });

  it("hides the reading link behind a set, and keeps it under a check", () => {
    expect(lines([], half).recent).toBeNull();
    expect(lines([sign]).recent).toBe("last");
    expect(lines([]).recent).toBe("last");
  });

  it("offers nothing until what could come first is known", () => {
    // Nothing has been read from the browser on the first render, so no line can move later.
    env.notebook = notebook([sign]);
    expect(renderToStaticMarkup(createElement(HomeNext, { course: COURSE }))).toBe("");
  });

  it("is empty when nothing has a new question ready", () => {
    expect(render([])).toBe("");
    expect(render([idea("a", "a", { status: "later" }), idea("b", "b", { status: "gap" }), idea("c", "c", { status: "cleared" })])).toBe("");
  });
});

describe("the next step after a set", () => {
  const item = (id: string, skill: string) => ({ ref: { id, revision: 1 }, section: "motion-graphs", skill, seen: "new" as const });
  const fb = (skill: string, title: string, correct = false): Feedback => ({
    correct,
    reply: "",
    answer: "",
    solution: [],
    explain: { title: `About ${title}`, href: `/learn/x#${skill}` },
    skill: { id: skill, title },
    similar: "new",
    later: true,
  });
  const answered = (results: [id: string, skill: string, title: string, right: boolean][]) => {
    let session: PracticeSession = newSession({ id: "set1", course: COURSE, topics: ["2.1"] }, results.map(([id, skill]) => item(id, skill)), 1000);
    const feedback: Record<string, Feedback> = {};
    for (const [id, skill, title, right] of results) {
      feedback[id] = fb(skill, title, right);
      session = recordAttempt(session, id, { answer: { choice: "a" }, submission: `s-${id}`, feedback: feedback[id] }, 2000);
    }
    return { session: { ...session, index: session.items.length }, feedback };
  };
  const render = (results: Parameters<typeof answered>[0]) => {
    const { session, feedback } = answered(results);
    const practice = { explain: async () => {}, feedback, busy: null, saving: true, questions: {} };
    const html = renderToStaticMarkup(
      createElement(PracticeResults, {
        practice: practice as never,
        session,
        empty: false,
        headingRef: { current: null },
        onOpen: () => {},
        onMore: () => {},
      }),
    );
    const card = html.slice(html.indexOf('aria-label="What to do next"'), html.indexOf("</section>"));
    return { html, said: text(`<x ${card}`), buttons: buttons(card) };
  };

  it("names the first idea, what to read and what the button practises, then counts the rest", () => {
    const { said, buttons } = render([
      ["q1", "acceleration-sign", "the sign of an acceleration", false],
      ["q2", "convert-units", "converting units", false],
      ["q3", "tangent", "tangents", false],
      ["q4", "measure-g", "measuring g", false],
      ["q5", "signed-area", "areas", true],
    ]);
    expect(said).toContain("Start with the sign of an acceleration: read About the sign of an acceleration, then try a new question on it.");
    expect(said).toContain("3 other ideas missed. Each has its own worked solution below.");
    expect(buttons).toEqual(["Practise the sign of an acceleration", "Practise all 4 ideas, one question on each"]);
    expect(said).not.toContain("Practise what you missed");
    expect(said).not.toMatch(/same ideas?/);
  });

  it("has one button when one idea was missed, however many questions on it", () => {
    const { said, buttons } = render([
      ["q1", "tangent", "tangents", false],
      ["q2", "tangent", "tangents", false],
      ["q3", "signed-area", "areas", true],
    ]);
    expect(buttons).toEqual(["Practise tangents"]);
    expect(said).not.toContain("other idea");
  });

  it("gives a guest the one sentence, and an account its own", () => {
    expect(text(render([["q1", "tangent", "tangents", false]]).html)).toContain(SENTENCE);
    env.owner = "user_a";
    const mine = text(render([["q1", "tangent", "tangents", false]]).html);
    expect(mine).toContain("Saved to your account.");
    expect(mine).not.toContain(GUEST_NOTE.stays);
  });
});

// Student-experience audit FLOW-07 and the first half of TRY-01.
describe("a clean set, a set with nothing right, and a hint in a check", () => {
  const lesson = { topicId: "2.1", title: "Equations of motion", href: "/learn/x", sections: { "motion-graphs": "Motion graphs" } };
  const question = { id: "q1", revision: 1, format: "choice", prompt: "<p>Which?</p>", hint: "<p>Look at the sign.</p>", choices: [{ id: "a", html: "A" }, { id: "b", html: "B" }], units: [] };
  const row = (id: string, skill: string, over: object = {}) => ({ ref: { id, revision: 1 }, section: "motion-graphs", skill, seen: "new" as const, ...over });
  const set = (rows: [id: string, skill: string, right: boolean, over?: object][]) => {
    let session: PracticeSession = newSession({ id: "set1", course: COURSE, topics: ["2.1"], section: "motion-graphs" }, rows.map(([id, skill, , over]) => row(id, skill, over)), 1000);
    for (const [id, , right] of rows) {
      session = recordAttempt(session, id, { answer: { choice: "a" }, submission: `s-${id}`, feedback: { correct: right } }, 2000);
    }
    return { ...session, index: session.items.length };
  };
  const results = (session: PracticeSession, questions: object = {}) => {
    const html = renderToStaticMarkup(
      createElement(PracticeResults, {
        practice: { explain: async () => {}, feedback: {}, busy: null, saving: true, questions } as never,
        session,
        lesson: lesson as never,
        empty: false,
        headingRef: { current: null },
        onOpen: () => {},
        onMore: () => {},
      }),
    );
    const card = html.slice(html.indexOf('aria-label="What to do next"'), html.indexOf("</section>"));
    return { html, all: text(html), said: text(`<x ${card}`), buttons: buttons(card), links: hrefs(card) };
  };

  it("lets a clean set end: a place to stop first, another set second, and the way out said once", () => {
    env.notebook = notebook([]);
    const { all, said, links, html } = results(set([["q1", "tangent", true], ["q2", "signed-area", true], ["q3", "tangent", true]]));
    expect(all).toContain("You got 3 of 3 right on the first try.");
    expect(said).toContain("Everything here was right. This is a good place to stop.");
    expect(said).not.toMatch(/Try another set|stays on your list/);
    expect(links[0]).toBe("/learn/x#motion-graphs");
    expect(said).toMatch(/Back to Motion graphs\s+Choose another set$/);
    expect(html.match(/Back to Motion graphs/g)).toHaveLength(1);
    expect(html).not.toContain('aria-label="Your mistakes"');
  });

  it("says why an idea is still open beside “everything was right”, and which one was cleared", () => {
    env.notebook = notebook([
      idea("acceleration-sign", "the sign of an acceleration", { status: "cleared", clearedOn: "2026-12-22", missedOn: "2026-12-21" }),
      idea("signed-area", "areas on velocity–time graphs", { status: "later", due: "2026-12-23", hinted: true, missedOn: "2026-12-21" }),
    ]);
    const { all, said } = results(set([["q1", "acceleration-sign", true, { review: true }], ["q2", "signed-area", true, { review: true, hint: true }]]));
    expect(all).toContain("You got 2 of 2 right on the first try.");
    expect(said).toContain("Everything here was right. 1 idea stays on your list for another day, and the reason is just below. This is a good place to stop.");
    expect(all).toContain("Cleared: the sign of an acceleration Right on a new question, without the hint, on a later day than the miss.");
    expect(all).toContain("New question tomorrow: areas on velocity–time graphs Right with the hint open. A right answer without the hint is what clears it.");
  });

  it("puts one worked solution above more questions when nothing was right, and keeps the score", () => {
    env.notebook = notebook([]);
    const missed = set([["q1", "tangent", false], ["q2", "signed-area", false], ["q3", "tangent", false]]);
    const { all, said, buttons } = results(missed, { q1: question });
    expect(all).toContain("You got 0 of 3 right on the first try.");
    expect(said).toContain("Go through one worked solution before more questions. The score above stays as it is.");
    expect(buttons).toEqual(["See the worked solution first", "Practise the first idea", "Practise all 2 ideas, one question on each"]);
    // With something right, practising the idea still leads and the solution is the quiet choice.
    const mixed = results(set([["q1", "tangent", false], ["q2", "signed-area", true]]), { q1: question });
    expect(mixed.buttons).toEqual(["Practise the first idea", "See the worked solution first"]);
    expect(mixed.said).not.toContain("before more questions");
  });

  const ask = (item: object, feedback: Record<string, Feedback> = {}) =>
    text(
      renderToStaticMarkup(
        createElement(Question, {
          practice: { feedback, invalid: null, failed: null, busy: null, elsewhere: {}, draft: () => {}, submit: async () => {}, explain: async () => {}, hint: () => {}, session: { course: COURSE, id: "set1" } } as never,
          item: item as never,
          question: question as never,
        }),
      ),
    );
  const right: Feedback = { correct: true, reply: "<p>Yes.</p>", answer: "", solution: [], explain: { title: "Signs", href: "/learn/x#signs" }, skill: { id: "acceleration-sign", title: "the sign of an acceleration" }, similar: null, later: false };

  it("says what a hint costs in a due check before it is opened, and only there", () => {
    const cost = "A right answer without it is what clears this idea";
    expect(ask(row("q1", "acceleration-sign", { review: true }))).toContain(cost);
    // Once it is open, the hint itself is what's on the screen.
    expect(ask(row("q1", "acceleration-sign", { review: true, hint: true }))).not.toContain(cost);
    // An ordinary question has nothing to clear.
    expect(ask(row("q1", "acceleration-sign"))).not.toContain(cost);
  });

  it("says a right answer with the hint leaves the idea open, where the answer is marked", () => {
    const attempt = { answer: { choice: "a" }, submission: "s-q1", correct: true, at: 2000 };
    const open = "You had the hint open, so this idea stays on your list.";
    expect(ask(row("q1", "acceleration-sign", { review: true, hint: true, attempt: { ...attempt, hint: true } }), { q1: right })).toContain(open);
    expect(ask(row("q1", "acceleration-sign", { review: true, attempt }), { q1: right })).not.toContain(open);
    expect(ask(row("q1", "acceleration-sign", { hint: true, attempt: { ...attempt, hint: true } }), { q1: right })).not.toContain(open);
  });
});

// BUG-01: “See the worked solution first” must end with the steps open, and say so while they load or fail.
describe("worked steps asked for from the results", () => {
  const question = { id: "q1", revision: 1, format: "choice", prompt: "<p>Which?</p>", hint: "", choices: [{ id: "a", html: "A" }, { id: "b", html: "B" }], units: [] };
  const item = {
    ref: { id: "q1", revision: 1 },
    section: "quantities",
    skill: "acceleration-sign",
    seen: "new" as const,
    attempt: { answer: { choice: "a" }, submission: "s-q1", correct: false, at: 2000 },
  };
  const feedback: Feedback = {
    correct: false,
    reply: "<p>Compare the signs.</p>",
    answer: "",
    solution: [{ title: "Compare the signs", html: "<p>Both are negative.</p>" }],
    explain: { title: "A negative acceleration", href: "/learn/x#negative-acceleration" },
    skill: { id: "acceleration-sign", title: "the sign of an acceleration" },
    similar: "new",
    later: true,
  };
  const render = (over: { feedback?: Record<string, Feedback>; failed?: string | null; showSteps?: boolean }) =>
    renderToStaticMarkup(
      createElement(Question, {
        practice: { feedback: over.feedback ?? {}, invalid: null, failed: over.failed ?? null, busy: null, elsewhere: {}, draft: () => {}, submit: async () => {}, explain: async () => {}, hint: () => {}, session: { course: COURSE } } as never,
        item: item as never,
        question: question as never,
        review: true,
        showSteps: over.showSteps,
      }),
    );

  it("says the steps are on their way while the feedback loads", () => {
    const html = render({ showSteps: true });
    expect(text(html)).toContain("Getting the worked solution…");
    expect(html).toContain('role="status"');
  });

  it("keeps a way to try again when the feedback can't be fetched", () => {
    const html = render({ showSteps: true, failed: "check" });
    expect(text(html)).toContain("Couldn’t load the worked solution. Your answer is still here.");
    expect(html).toContain('role="alert"');
    expect(buttons(html)).toContain("Try again");
  });

  it("says none of that for a row opened by hand", () => {
    const html = render({ failed: "check" });
    expect(text(html)).not.toContain("worked solution");
    expect(buttons(html)).toEqual(["Show feedback"]);
  });

  it("has the steps in their own labelled box, ready to open, once the feedback is here", () => {
    const html = render({ showSteps: true, feedback: { q1: feedback } });
    expect(html).toMatch(/<details[^>]*group\/solution[^>]*>\s*<summary[^>]*>Worked solution/);
    expect(text(html)).toContain("Compare the signs Both are negative.");
    expect(text(html)).not.toContain("Getting the worked solution");
  });
});

describe("what the dashboard says a student has read", () => {
  const said = (read: number, lessons: number) => text(renderToStaticMarkup(createElement(SubjectEvidence, { read, lessons, notebook: null })));

  // The pilot has one lesson written for it. Until 7.5.5 the count was out of every published topic.
  it("counts the lessons it was given, in words that fit one", () => {
    expect(said(1, 1)).toBe("1 of 1 lesson marked read");
    expect(said(2, 5)).toBe("2 of 5 lessons marked read");
    expect(said(0, 1)).toBe("");
  });
});
