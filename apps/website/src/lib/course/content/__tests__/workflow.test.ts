import { newItem } from "../seeds";
import { bodySchema } from "../schema";
import { describe, expect, it, vi } from "vitest";
import { ContentError } from "../errors";
import { hasPendingEdit, independentlyReviewed, isHidden, latestRevision, liveNotes, liveRevision, reviewersOf, statusOf, writerOf, type Item } from "../types";
import {
  addNote,
  approve,
  discardDraft,
  hideItem,
  MAX_REVISIONS,
  requestChanges,
  restore,
  saveDraft,
  showItem,
  submit,
  type Actor,
} from "../workflow";
import { at, blankItem, body, reviewer, robot, writer } from "./helpers";

vi.mock("server-only", () => ({}));

let tick = 0;
const now = () => at(++tick);
const refused = (run: () => unknown, status: number, code?: string) => {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(ContentError);
    expect((error as ContentError).status).toBe(status);
    if (code) expect((error as ContentError).code).toBe(code);
    return;
  }
  throw new Error("expected a refusal");
};

const sent = (item: Item, prompt: string, actor: Actor = writer) => submit(item, actor, { body: body(prompt) }, now());
const ok = (item: Item, revision: number) => approve(item, reviewer, { revision }, now());
/** Revisions 1..n, each approved in turn. */
const approvedRevisions = (n: number) => {
  let item = blankItem();
  for (let r = 1; r <= n; r++) item = ok(sent(item, `v${r}`), r);
  return item;
};
const promptOf = (item: Item, revision: number) => (item.revisions.find((r) => r.revision === revision)!.body as { prompt: string }).prompt;

describe("saveDraft", () => {
  it("keeps unfinished work with who and what it was based on", () => {
    const next = saveDraft(approvedRevisions(1), writer, { body: body("edit"), note: "why", source: "p12" }, now());
    expect(next.draft).toMatchObject({ base: 1, origin: "person", note: "why", source: "p12", by: { userId: writer.userId } });
    expect(next.version).toBe(approvedRevisions(1).version + 1);
    expect(statusOf(next)).toBe("draft");
  });

  it("records the origin of whoever wrote it", () => {
    expect(saveDraft(blankItem(), robot, { body: body() }, now()).draft?.origin).toBe("ai");
  });

  it("logs one line for a stretch of editing by the same person, and a new one for someone else", () => {
    const first = saveDraft(blankItem(), writer, { body: body("a") }, now());
    const again = saveDraft(first, writer, { body: body("b") }, now());
    expect(again.history).toHaveLength(1);
    expect(again.version).toBe(first.version + 1);
    expect(again.draft?.base).toBe(0);
    const other = saveDraft(again, { ...reviewer, canReview: false }, { body: body("c") }, now());
    expect(other.history).toHaveLength(2);
  });

  it("pulls an item out of review", () => {
    const waiting = sent(approvedRevisions(1), "v2");
    expect(waiting.review).toEqual({ revision: 2, status: "waiting" });
    const next = saveDraft(waiting, writer, { body: body("v2b") }, now());
    expect(next.review).toBeNull();
    expect(next.history.at(-1)?.type).toBe("drafted");
    refused(() => approve(next, reviewer, { revision: 2 }, now()), 409, "stale");
  });

  it("leaves a revision that was sent back as it was", () => {
    const back = requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 1, reasons: ["typo"], note: "fix" }, now());
    expect(saveDraft(back, writer, { body: body("v1b") }, now()).review).toEqual({ revision: 1, status: "sent_back" });
  });

  it("doesn't change the item it was given", () => {
    const item = approvedRevisions(1);
    const before = JSON.stringify(item);
    saveDraft(item, writer, { body: body("x") }, now());
    expect(JSON.stringify(item)).toBe(before);
  });
});

describe("discardDraft", () => {
  it("refuses when there is no draft", () => {
    refused(() => discardDraft(approvedRevisions(1), writer, now()), 409, "stale");
  });

  it("leaves an approved item as it was", () => {
    const item = approvedRevisions(1);
    const next = discardDraft(saveDraft(item, writer, { body: body("x") }, now()), writer, now());
    expect(next.draft).toBeNull();
    expect(next.review).toBeNull();
    expect(liveRevision(next)).toBe(1);
    expect(next.history.at(-1)?.type).toBe("discarded");
  });

  it("puts a revision that was never decided back to waiting", () => {
    const pulled = saveDraft(sent(blankItem(), "v1"), writer, { body: body("v1b") }, now());
    expect(pulled.review).toBeNull();
    expect(discardDraft(pulled, writer, now()).review).toEqual({ revision: 1, status: "waiting" });
  });

  it("keeps a sent-back revision sent back", () => {
    const back = requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 1, reasons: [], note: "no" }, now());
    const next = discardDraft(saveDraft(back, writer, { body: body("z") }, now()), writer, now());
    expect(next.review).toEqual({ revision: 1, status: "sent_back" });
  });

  it("leaves a new question with nothing, so the store can drop it", () => {
    const next = discardDraft(saveDraft(blankItem(), writer, { body: body() }, now()), writer, now());
    expect(next.revisions).toEqual([]);
    expect(next.draft).toBeNull();
    expect(next.review).toBeNull();
  });
});

describe("submit", () => {
  it("freezes the work as the next revision and asks for a review", () => {
    const first = sent(blankItem(), "v1");
    expect(first.revisions).toMatchObject([{ revision: 1, origin: "person", by: { userId: writer.userId } }]);
    expect(first.review).toEqual({ revision: 1, status: "waiting" });
    expect(first.draft).toBeNull();
    expect(statusOf(first)).toBe("waiting");
    const next = sent(ok(first, 1), "v2");
    expect(next.revisions.map((r) => r.revision)).toEqual([1, 2]);
    expect(next.history.at(-1)).toMatchObject({ type: "submitted", revision: 2 });
  });

  it("clears the draft it came from", () => {
    const draft = saveDraft(blankItem(), writer, { body: body("v1") }, now());
    expect(submit(draft, writer, { body: body("v1") }, now()).draft).toBeNull();
  });

  it("refuses text that is the same as the last revision", () => {
    refused(() => sent(sent(blankItem(), "v1"), "v1"), 409);
    refused(() => sent(ok(sent(blankItem(), "v1"), 1), "v1"), 409);
  });

  it("takes the same text again after it was sent back", () => {
    const back = requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 1, reasons: [], note: "n" }, now());
    expect(sent(back, "v1").review).toEqual({ revision: 2, status: "waiting" });
  });

  it("refuses at the limit of revisions", () => {
    const full = blankItem({
      revisions: Array.from({ length: MAX_REVISIONS }, (_, i) => ({
        revision: i + 1,
        body: body(`v${i}`),
        by: writer,
        at: at(0),
        origin: "person" as const,
        note: "",
        source: "",
      })),
    });
    refused(() => sent(full, "one more"), 409);
  });

  it("never carries an approval over to a later edit", () => {
    const item = approvedRevisions(1);
    const next = sent(item, "v2");
    expect(next.approvals.map((a) => a.revision)).toEqual([1]);
    expect(next.review?.revision).toBe(2);
    refused(() => approve(next, reviewer, { revision: 1 }, now()), 409, "stale");
    expect(liveRevision(next)).toBe(1);
  });

  it("records the blind solution and the AI origin", () => {
    const blind = { by: "solver", answer: "5", working: "10/2", agrees: true, concerns: [] };
    const next = submit(blankItem(), robot, { body: body(), blind }, now());
    expect(next.revisions[0]).toMatchObject({ origin: "ai", blind });
  });
});

describe("approve", () => {
  it("gives exactly the revision that was waiting to students", () => {
    const next = ok(sent(blankItem(), "v1"), 1);
    expect(liveRevision(next)).toBe(1);
    expect(next.review).toBeNull();
    expect(statusOf(next)).toBe("approved");
    expect(next.history.at(-1)).toMatchObject({ type: "approved", revision: 1, previous: null });
  });

  it("says what students had before", () => {
    const next = ok(sent(approvedRevisions(1), "v2"), 2);
    expect(next.history.at(-1)?.previous).toBe(1);
  });

  it("refuses a revision that isn't the one waiting, or when nothing is waiting", () => {
    const item = sent(blankItem(), "v1");
    refused(() => approve(item, reviewer, { revision: 2 }, now()), 409, "stale");
    refused(() => approve(approvedRevisions(1), reviewer, { revision: 1 }, now()), 409, "stale");
    refused(() => approve(blankItem(), reviewer, { revision: 1 }, now()), 409, "stale");
  });

  it("refuses a revision that is replaced while someone reviews it", () => {
    const item = saveDraft(sent(blankItem(), "v1"), writer, { body: body("v1b") }, now());
    refused(() => approve(item, reviewer, { revision: 1 }, now()), 409, "stale");
  });

  it("refuses a sent-back revision", () => {
    const back = requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 1, reasons: [], note: "n" }, now());
    refused(() => approve(back, reviewer, { revision: 1 }, now()), 409, "stale");
  });

  it("marks a reviewer approving their own work", () => {
    const own = approve(sent(blankItem(), "v1", reviewer), reviewer, { revision: 1, note: "ok", seconds: 40 }, now());
    expect(own.history.at(-1)).toMatchObject({ own: true, note: "ok", seconds: 40 });
    expect(ok(sent(blankItem(), "v1"), 1).history.at(-1)).not.toHaveProperty("own");
  });
});

describe("who may review", () => {
  const waiting = () => sent(approvedRevisions(1), "v2");
  const hidden = () => hideItem(approvedRevisions(2), writer, { reason: "wrong" }, now());
  const nobody: Actor = { ...writer, canReview: false };

  it("lets only a reviewer approve, send back, restore and show", () => {
    refused(() => approve(waiting(), nobody, { revision: 2 }, now()), 403);
    refused(() => requestChanges(waiting(), nobody, { revision: 2, reasons: [], note: "n" }, now()), 403);
    refused(() => restore(approvedRevisions(2), nobody, { revision: 1, note: "n" }, now()), 403);
    refused(() => showItem(hidden(), nobody, { note: "n" }, now()), 403);
    expect(approve(waiting(), reviewer, { revision: 2 }, now()).approvals).toHaveLength(2);
    expect(showItem(hidden(), reviewer, { note: "n" }, now()).hidden).toEqual([]);
  });

  it("never lets automation do any of it, even marked as a reviewer", () => {
    expect(robot.canReview).toBe(true);
    refused(() => approve(waiting(), robot, { revision: 2 }, now()), 403);
    refused(() => requestChanges(waiting(), robot, { revision: 2, reasons: [], note: "n" }, now()), 403);
    refused(() => restore(approvedRevisions(2), robot, { revision: 1, note: "n" }, now()), 403);
    refused(() => showItem(hidden(), robot, { note: "n" }, now()), 403);
    refused(() => hideItem(approvedRevisions(1), robot, { reason: "wrong" }, now()), 403);
  });

  it("still lets automation write and submit", () => {
    const next = submit(saveDraft(blankItem(), robot, { body: body() }, now()), robot, { body: body() }, now());
    expect(next.review).toEqual({ revision: 1, status: "waiting" });
  });
});

describe("requestChanges", () => {
  it("sends the waiting revision back with the reasons", () => {
    const next = requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 1, reasons: ["typo", "unclear"], note: "fix it", seconds: 12 }, now());
    expect(next.review).toEqual({ revision: 1, status: "sent_back" });
    expect(next.history.at(-1)).toMatchObject({ type: "changes_requested", revision: 1, reasons: ["typo", "unclear"], note: "fix it", seconds: 12 });
    expect(statusOf(next)).toBe("sent_back");
    expect(next.approvals).toEqual([]);
  });

  it("refuses a revision that isn't waiting", () => {
    refused(() => requestChanges(approvedRevisions(1), reviewer, { revision: 1, reasons: [], note: "n" }, now()), 409, "stale");
    refused(() => requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 2, reasons: [], note: "n" }, now()), 409, "stale");
  });

  it("can take away what students have in the same step", () => {
    const next = requestChanges(sent(approvedRevisions(1), "v2"), reviewer, { revision: 2, reasons: ["wrong-answer"], note: "wrong", hide: true }, now());
    expect(isHidden(next)).toBe(true);
    expect(next.hidden).toMatchObject([{ revision: 1, reason: "wrong" }]);
    expect(next.review).toEqual({ revision: 2, status: "sent_back" });
    expect(next.history.map((h) => h.type).slice(-2)).toEqual(["changes_requested", "hidden"]);
  });

  it("doesn't hide twice", () => {
    const hidden = hideItem(sent(approvedRevisions(1), "v2"), reviewer, { reason: "early" }, now());
    const next = requestChanges(hidden, reviewer, { revision: 2, reasons: [], note: "n", hide: true }, now());
    expect(next.hidden).toHaveLength(1);
  });

  it("still sends it back when students have nothing to hide", () => {
    const next = requestChanges(sent(blankItem(), "v1"), reviewer, { revision: 1, reasons: [], note: "n", hide: true }, now());
    expect(next.hidden).toEqual([]);
    expect(next.review?.status).toBe("sent_back");
  });

  it("leaves what students have alone without hide", () => {
    const next = requestChanges(sent(approvedRevisions(1), "v2"), reviewer, { revision: 2, reasons: [], note: "n" }, now());
    expect(next.hidden).toEqual([]);
    expect(liveRevision(next)).toBe(1);
  });
});

describe("restore", () => {
  it("makes a new, higher revision with the old text, approved at once", () => {
    const item = approvedRevisions(3);
    const next = restore(item, reviewer, { revision: 1, note: "back" }, now());
    expect(latestRevision(next)).toBe(4);
    expect(next.revisions.length).toBe(4);
    expect(next.revisions[3]).toMatchObject({ revision: 4, restores: 1, origin: "person", note: "back", by: { userId: reviewer.userId } });
    expect(promptOf(next, 4)).toBe("v1");
    expect(liveRevision(next)).toBe(4);
    expect(next.approvals.map((a) => a.revision)).toEqual([1, 2, 3, 4]);
    expect(next.history.at(-1)).toMatchObject({ type: "restored", revision: 4, previous: 3 });
    expect(promptOf(next, 3)).toBe("v3");
  });

  it("points at the original when restoring a restored revision", () => {
    const once = restore(approvedRevisions(2), reviewer, { revision: 1, note: "a" }, now());
    const twice = restore(ok(sent(once, "v4"), 4), reviewer, { revision: 3, note: "b" }, now());
    expect(twice.revisions.at(-1)).toMatchObject({ revision: 5, restores: 1 });
  });

  it("keeps work in progress", () => {
    const item = saveDraft(approvedRevisions(2), writer, { body: body("wip") }, now());
    const next = restore(item, reviewer, { revision: 1, note: "n" }, now());
    expect(next.draft?.body).toEqual(body("wip"));
  });

  it("refuses a revision that was never approved, or doesn't exist", () => {
    const item = sent(approvedRevisions(1), "v2");
    const back = requestChanges(item, reviewer, { revision: 2, reasons: [], note: "n" }, now());
    refused(() => restore(back, reviewer, { revision: 2, note: "n" }, now()), 409);
    refused(() => restore(approvedRevisions(2), reviewer, { revision: 9, note: "n" }, now()), 409);
    refused(() => restore(blankItem(), reviewer, { revision: 1, note: "n" }, now()), 409);
  });

  it("refuses the revision students already have", () => {
    refused(() => restore(approvedRevisions(2), reviewer, { revision: 2, note: "n" }, now()), 409);
  });

  it("refuses a revision that was hidden, and every one before it", () => {
    const hidden = hideItem(approvedRevisions(3), reviewer, { reason: "wrong" }, now());
    for (const revision of [1, 2, 3]) refused(() => restore(hidden, reviewer, { revision, note: "n" }, now()), 409);
    const shown = showItem(hidden, reviewer, { note: "right" }, now());
    expect(liveRevision(restore(shown, reviewer, { revision: 1, note: "n" }, now()))).toBe(4);
  });

  it("stays refused for a hidden revision after a newer one is approved", () => {
    const fixed = ok(sent(hideItem(approvedRevisions(2), reviewer, { reason: "wrong" }, now()), "v3"), 3);
    refused(() => restore(fixed, reviewer, { revision: 1, note: "n" }, now()), 409);
    expect(isHidden(fixed)).toBe(false);
  });

  it("refuses while another revision waits for a decision", () => {
    refused(() => restore(sent(approvedRevisions(2), "v3"), reviewer, { revision: 1, note: "n" }, now()), 409);
  });
});

describe("hideItem and showItem", () => {
  it("takes away what students have now", () => {
    const next = hideItem(approvedRevisions(2), writer, { reason: "wrong answer" }, now());
    expect(next.hidden).toMatchObject([{ revision: 2, reason: "wrong answer" }]);
    expect(isHidden(next)).toBe(true);
    expect(statusOf(next)).toBe("hidden");
    expect(next.history.at(-1)).toMatchObject({ type: "hidden", revision: 2, note: "wrong answer" });
  });

  it("refuses when it is already hidden or students can't see anything", () => {
    refused(() => hideItem(hideItem(approvedRevisions(1), writer, { reason: "a" }, now()), writer, { reason: "b" }, now()), 409, "stale");
    refused(() => hideItem(sent(blankItem(), "v1"), writer, { reason: "a" }, now()), 409);
    refused(() => hideItem(blankItem(), writer, { reason: "a" }, now()), 409);
  });

  it("can hide our first draft while it is all students could see", () => {
    const seed = blankItem({
      revisions: [{ revision: 1, body: body(), by: { userId: "code", name: "First draft" }, at: at(0), origin: "code", note: "", source: "" }],
      review: { revision: 1, status: "waiting" },
    });
    expect(hideItem(seed, writer, { reason: "bad" }, now()).hidden).toMatchObject([{ revision: 1 }]);
  });

  it("goes away again with a newer approved revision", () => {
    const next = ok(sent(hideItem(approvedRevisions(1), writer, { reason: "a" }, now()), "v2"), 2);
    expect(isHidden(next)).toBe(false);
    expect(next.hidden).toHaveLength(1);
  });

  it("shows again only what is hidden", () => {
    const hidden = hideItem(approvedRevisions(1), writer, { reason: "a" }, now());
    const next = showItem(hidden, reviewer, { note: "it was right" }, now());
    expect(isHidden(next)).toBe(false);
    expect(next.history.at(-1)).toMatchObject({ type: "shown", revision: 1, note: "it was right" });
    refused(() => showItem(next, reviewer, { note: "n" }, now()), 409, "stale");
  });

  it("raises the version on every change", () => {
    const item = approvedRevisions(1);
    const hidden = hideItem(item, writer, { reason: "a" }, now());
    expect(hidden.version).toBe(item.version + 1);
    expect(showItem(hidden, reviewer, { note: "n" }, now()).version).toBe(hidden.version + 1);
  });
});

// Audit finding A10: an approval by whoever wrote the text is not independent evidence.
describe("who has checked what students get", () => {
  const carl: Actor = { userId: "carl", name: "Carl", canReview: true, origin: "person" };
  const selfApproved = () => approve(sent(blankItem(), "v1", reviewer), reviewer, { revision: 1 }, now());

  it("counts an approval by someone who didn't write it", () => {
    const item = ok(sent(blankItem(), "v1"), 1);
    expect(writerOf(item, 1)).toBe(writer.userId);
    expect(reviewersOf(item, 1)).toEqual([reviewer.userId]);
    expect(independentlyReviewed(item)).toBe(true);
  });

  it("doesn't count an approval by its own writer", () => {
    const item = selfApproved();
    expect(liveRevision(item)).toBe(1);
    expect(independentlyReviewed(item)).toBe(false);
  });

  it("counts once a second reviewer records their own check of that exact version", () => {
    const item = addNote(selfApproved(), carl, { revision: 1, kind: "independent", seconds: 300 }, now());
    expect(independentlyReviewed(item)).toBe(true);
    expect(item.notes).toMatchObject([{ revision: 1, kind: "independent", by: { userId: "carl" }, seconds: 300 }]);
    expect(item.history.at(-1)).toMatchObject({ type: "noted", revision: 1, seconds: 300 });
    expect(item.version).toBe(selfApproved().version + 1);
  });

  it("never lets the writer vouch for their own version, or anyone who can't review", () => {
    refused(() => addNote(selfApproved(), reviewer, { revision: 1, kind: "independent" }, now()), 403);
    refused(() => addNote(selfApproved(), writer, { revision: 1, kind: "independent" }, now()), 403);
    refused(() => addNote(selfApproved(), robot, { revision: 1, kind: "independent" }, now()), 403);
  });

  it("refuses a check of anything but the version students get", () => {
    refused(() => addNote(sent(blankItem(), "v1"), carl, { revision: 1, kind: "independent" }, now()), 409);
    const two = ok(sent(selfApproved(), "v2"), 2);
    refused(() => addNote(two, carl, { revision: 1, kind: "independent" }, now()), 409, "stale");
    const hidden = hideItem(selfApproved(), writer, { reason: "wrong" }, now());
    refused(() => addNote(hidden, carl, { revision: 1, kind: "independent" }, now()), 409);
  });

  it("records one check for each reviewer", () => {
    const once = addNote(selfApproved(), carl, { revision: 1, kind: "independent" }, now());
    refused(() => addNote(once, carl, { revision: 1, kind: "independent" }, now()), 409, "stale");
  });

  it("stops counting when the text changes, and the old check stays in the record", () => {
    const checked = addNote(selfApproved(), carl, { revision: 1, kind: "independent" }, now());
    const edited = approve(sent(checked, "v2", reviewer), reviewer, { revision: 2 }, now());
    expect(liveRevision(edited)).toBe(2);
    expect(independentlyReviewed(edited)).toBe(false);
    expect(edited.notes).toHaveLength(1);
    expect(liveNotes(edited, "independent")).toEqual([]);
  });

  it("follows a restored version back to who wrote and checked the original", () => {
    // Ben wrote v1 and Ann approved it. Ann then wrote and approved v2 herself, and restored v1.
    let item = ok(sent(blankItem(), "v1"), 1);
    item = approve(sent(item, "v2", reviewer), reviewer, { revision: 2 }, now());
    expect(independentlyReviewed(item)).toBe(false);
    item = restore(item, reviewer, { revision: 1, note: "back" }, now());
    expect(liveRevision(item)).toBe(3);
    expect(writerOf(item, 3)).toBe(writer.userId);
    expect(independentlyReviewed(item)).toBe(true);
    // Restoring a version only its writer approved doesn't make it independent.
    let own = selfApproved();
    own = ok(sent(own, "v2"), 2);
    own = restore(own, reviewer, { revision: 1, note: "back" }, now());
    expect(writerOf(own, 3)).toBe(reviewer.userId);
    expect(independentlyReviewed(own)).toBe(false);
  });

  it("says when something is being changed", () => {
    const item = ok(sent(blankItem(), "v1"), 1);
    expect(hasPendingEdit(item)).toBe(false);
    expect(hasPendingEdit(saveDraft(item, writer, { body: body("v2") }, now()))).toBe(true);
    expect(hasPendingEdit(sent(item, "v2"))).toBe(true);
    expect(hasPendingEdit(requestChanges(sent(item, "v2"), reviewer, { revision: 2, reasons: ["typo"], note: "n" }, now()))).toBe(true);
  });
});

describe("a reviewer's reason for counting something twice", () => {
  const carl: Actor = { userId: "carl", name: "Carl", canReview: true, origin: "person" };
  const live = () => ok(sent(blankItem(), "v1"), 1);
  const reason = "A student who has done one still has to choose the method for the other.";

  it("is kept with the exact version and the other question's version", () => {
    const item = addNote(live(), carl, { revision: 1, kind: "distinct", about: "q2", aboutRevision: 4, note: reason }, now());
    expect(liveNotes(item, "distinct")).toMatchObject([{ about: "q2", aboutRevision: 4, note: reason, by: { name: "Carl" } }]);
    expect(item.history.at(-1)?.note).toContain("distinct: q2");
  });

  it("needs something to compare with and a real reason", () => {
    refused(() => addNote(live(), carl, { revision: 1, kind: "distinct", note: reason }, now()), 422);
    refused(() => addNote(live(), carl, { revision: 1, kind: "distinct", about: "q1", note: reason }, now()), 422);
    refused(() => addNote(live(), carl, { revision: 1, kind: "distinct", about: "q2", note: "It differs." }, now()), 422);
    refused(() => addNote(live(), carl, { revision: 1, kind: "shared", note: reason }, now()), 422);
  });

  it("can't come from whoever wrote the version", () => {
    refused(() => addNote(live(), { ...writer, canReview: true }, { revision: 1, kind: "distinct", about: "q2", note: reason }, now()), 403);
  });

  it("replaces the same reviewer's earlier reason, and keeps another reviewer's", () => {
    let item = addNote(live(), carl, { revision: 1, kind: "shared", about: "example-1", note: reason }, now());
    item = addNote(item, carl, { revision: 1, kind: "shared", about: "example-1", note: `${reason} Checked again.` }, now());
    item = addNote(item, reviewer, { revision: 1, kind: "shared", about: "example-1", note: reason }, now());
    expect(liveNotes(item, "shared").map((n) => n.by.userId)).toEqual(["carl", reviewer.userId]);
    expect(liveNotes(item, "shared")[0].note).toContain("Checked again");
  });

  it("goes stale with the version it was about", () => {
    const noted = addNote(live(), carl, { revision: 1, kind: "shared", about: "example-1", note: reason }, now());
    const next = ok(sent(noted, "v2"), 2);
    expect(liveNotes(next, "shared")).toEqual([]);
    expect(next.notes).toHaveLength(1);
  });
});

describe("plans and figures", () => {
  const plan = {
    topicId: "3.1", points: [{ id: "3.1.1", summary: "Force" }],
    sections: [{ id: "forces", title: "Forces", points: ["3.1.1"], parts: [{ id: "push", title: "Push" }] }],
    skills: [{ id: "add", title: "Add forces", section: "forces" }], misconceptions: [], checks: {}, reserves: { add: "sum" },
  };
  const figure = {
    source: {
      use: "notes", id: "push", subject: "Physics", recipe: "forces", point: "Find the force.", title: "Force",
      desc: "A single arrow points horizontally to the right.", colours: {}, numbers: {},
      parts: [{ part: "arrow", from: [100, 150], to: [400, 150], quantity: "force" }],
    },
    sourceRevision: 1, svg: "<svg/>",
  };
  it.each([["plan", "3.1", plan], ["figure", "push", figure]] as const)("reviews a %s by its own ID", (kind, ref, raw) => {
    const item = newItem("c", kind, ref, "3.1");
    expect(item._id).toBe(`c:${kind}:${ref}`);
    const input = { body: bodySchema(kind).parse(raw) };
    const draft = saveDraft(item, robot, input, now());
    refused(() => submit(draft, robot, { body: body("wrong shape") }, now()), 422);
    const waiting = submit(draft, robot, input, now());
    refused(() => approve(waiting, robot, { revision: 1 }, now()), 403);
    const back = requestChanges(waiting, reviewer, { revision: 1, reasons: ["unclear"], note: "Check it" }, now());
    expect(statusOf(back)).toBe("sent_back");
    expect(liveRevision(ok(submit(back, robot, input, now()), 2))).toBe(2);
  });
});
