# Physics 9702 Phase 7.5 · progress

Live tracker for the [Phase 7.5 plan](physics-phase-7-5.md), which answers the [Phase 7 audit](../audits/physics-phase-7-audit.md). Update it in every Phase 7.5 pull request. Evidence is in the [verification report](../audits/physics-phase-7-5-verification.md).

Last updated 22 December 2026, at the end of 7.5.4.

**Where things stand.** Student invitations: **no go.** The five wrong answers the audit found are no longer marked right (A01), but the rule that replaced the old one is an engineering proposal that no teacher has signed. The site can now tell a point that is written from one that is reviewed by someone who didn't write it (A10), and on the first drafts it reported 0 of 9 points ready and five gaps. Revision 2 of the lesson and one new question answer four of them and the audit's two wording findings (A09, A18), as drafts that wait for a reviewer: the site still reports 0 of 9 ready. The absence of any qualified review (A02) is still open. Home, the course page and the chapter page now lead to the one interactive lesson and say in words which notes are older (A06, A16), and the reader's toolbar is whole at 320 px (A11). No student has used the pilot and no teacher has reviewed it. Phase 8 has not been started.

**If this session was interrupted:** the phase table says what is done. Each pull request is stacked on the one before it, and none is merged. Carry on from the first phase not marked done, on a new branch from the last finished one.

## Phases

| Phase | Findings | Status | Pull request |
|---|---|---|---|
| 7.5.1 Reproducible, private rehearsal | A03, A04, A05 (part) | **Done, in review** | [#62](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/62), draft, not merged |
| 7.5.2 Numerical marking contract | A01, A20 | **Done, in review.** The marking policy is not signed | [#63](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/63), draft, stacked on #62, not merged |
| 7.5.3a Review controls | A10, A02 (the controls only) | **Done, in review** | [#65](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/65), draft, stacked on #63, not merged |
| 7.5.3b Content corrections | A09, A18, A02 (part) | **Done as drafts, in review.** Nothing is approved. Needs a qualified reviewer to close | [#66](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/66), draft, stacked on #65, not merged |
| 7.5.4 Discovery, navigation and reading | A06, A11, A16, A19 | **Done, in review.** Not tried on a physical phone or with a screen reader | [#67](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/67), draft, stacked on #66, not merged |
| 7.5.5 Returning students, identity and recovery | A05, A07, A12, A13 | Not started. Needs the owner's test accounts | |
| 7.5.6 Measurement, reliability and regression | A08, A14, A15, A17 | Not started | |
| 7.5.7 Moderated student beta preparation | | Not started. No student contacted | |

## Findings

Classification is one of: Confirmed, Already fixed, Incorrect, Partially applicable, Requires human verification, Intentionally deferred. "Confirmed" means reproduced in this work, and says how. A finding not yet reproduced says so: it is taken from the audit until its phase starts, where reproducing it is the first step.

No audit finding has been found to be incorrect so far. One was wider than reported (A03).

| ID | Finding, in short | Classification | Status | Evidence, files and tests |
|---|---|---|---|---|
| A01 | Five wrong numerical answers are marked right | **Confirmed.** All five reproduced through the real `grade()` before the change | **Fixed in code. Requires human verification:** the rule is a proposal until a teacher signs it. All 22 typed-number questions have revision 2, marked by the exact value or a correct rounding of it. Revision 1 is kept for saved sets | `lib/course/practice/precision.ts`, `grade.ts`, `number.ts`, `questions/types.ts`, `content/checks.ts`. 79 new tests in all for this phase. Browser: 12 of 12. [Proposed policy](../audits/physics-phase-7-5-teacher-review.md) |
| A02 | No qualified review of the five sections or 50 questions | **Confirmed**, and **requires human verification** to close | Open. 7.5.3a built what a review is recorded with, and wrote the reviewer's procedure. No review has happened | The preflight reports "5 of 5" and "51 of 51 are unreviewed drafts", and "0 of 9 ready for a pilot", on every run. Only a qualified Physics reviewer can close it |
| A03 | A local sign-in sends name and email to live analytics | **Confirmed, and wider than audited.** Four server callers, not one, and the live token is in the local env | **Fixed for local, test and rehearsal builds.** Production behaviour unchanged: see open decisions 1–3 | `lib/analytics/policy.ts`, `lib/posthog-server.ts`, `instrumentation-client.ts`, `next.config.mjs`. 34 tests. Browser runs: 0 analytics requests |
| A04 | An empty database gives an empty course and a 404, with nothing said | **Confirmed** | **Fixed for a rehearsal** by the fixture, the preflight and a cleared cache on start. The lesson still depends on a published topic record, by design. The day-long cache is A15 | `lib/physics9702/rehearsal/`, `pnpm pilot:*`. 61 tests. Two clean starts |
| A05 | Account separation and the deletion boundary are not certified | **Partially applicable** now, **requires human verification** for the rest | Part done. Two synthetic accounts and two guest profiles shown separate. Custody and deletion written down. **Open → 7.5.5:** real sign-in with two test accounts, switching accounts offline, restore on a second device | `fixture.db.test.ts`, browser runs, [rehearsal guide](physics-phase-7-5-rehearsal.md) |
| A06 | Home's Physics tile and the course page lead away from the pilot | **Confirmed.** Reproduced at five widths: the tile opened `/resources/physics`, and "Start here" opened the older 1.1 notes | **Fixed, for a course with a verified syllabus only.** The tile names the syllabus, opens the course at the level chosen (or offers both levels once), and keeps "Community resources" as its own link. The course page has one pale cyan strip (level, exam years, "1 interactive topic") whose one button starts or resumes 2.1. The list says "Interactive lesson" or "Older notes" in words, and the count no longer calls older notes lessons. Home to the lesson is two actions. With the pilot off nothing changes. The dashboard's lesson count is 7.5.5 | `lib/course/view.ts`, `catalogue.ts`, `StartCard.tsx`, `CourseOutline.tsx`, `SubjectGrid.tsx`, `NotesDirectory.tsx`. `view.test.ts`, `discovery.test.tsx`, `catalogue.db.test.ts`. Browser: 80 of 80 |
| A07 | "Sign in to keep them" suggests guest work will follow | **Confirmed in code.** The wording is in `components/practice/Mistakes.tsx`, and guest work is deliberately kept apart | Open → 7.5.5 | |
| A08 | Events can't tell a delayed success from a repeat | **Confirmed in code.** `practice_answer_checked` has no skill and no first or delayed class | Open → 7.5.6 | `lib/course/track.ts` |
| A09 | "Derive" and "describe" can be passed by recognition | **Confirmed.** The lesson's questions for 2.1.6 and 2.1.8 are multiple choice, and no first draft asked a student to produce anything | **Drafted. Requires human verification.** Three tasks to do on paper before the worked steps show: sketch a motion (2.1.2), derive the equations (2.1.6), describe the experiment (2.1.8). Never marked, sent or saved. Coverage now requires one for each of those points. A teacher scoring two unseen written tasks is in the beta protocol, not done | `lessons/physics-9702-2-1.r2.ts`, `lessons/types.ts`, `LessonBlocks.tsx`, `content/coverage.ts`. `lesson-revision-2.test.ts`, `write-first.test.tsx`. Browser: 61 of 61 |
| A10 | Coverage counts items, and a reviewer may approve their own work | **Confirmed.** The old count said 9 of 9 for the first drafts once one person approved everything, their own writing included, and counted a question and its look-alike as two | **Fixed in code.** Each point is written, reviewed or pilot ready. An approval by the writer doesn't count until someone else approves or records their own check of that exact version. Look-alike questions and a shared example count once unless a reviewer who wrote neither says why. An edit, a withdrawal or an open report ends readiness. **Requires human verification** for the review itself: the code shows two people were involved, never that either is a teacher | `content/coverage.ts`, `alike.ts`, `workflow.ts`, `types.ts`, `staff.ts`, `pilot-study-server.ts`, staff `CoveragePoints.tsx`, `WhoChecked.tsx`, `Decide.tsx`. 36 new tests. The staff pages were not opened in a browser: they need a real sign-in |
| A11 | Cramped, truncated controls at 320 px | **Confirmed.** At 320 the button read "2.1 sectio…", and two tabs were 40 px wide | **Fixed.** The button always reads "Sections". Where the student is has its own line below the bar, which wraps and takes no space, so the page never moves. Every target is at least 44 px. 16 px gutters. Escape returns focus to the button | `LessonBar.tsx`, `LessonReader.tsx`. `discovery.test.tsx`. Browser at 390, 320 and 200% zoom. **Not tried on a physical phone** |
| A12 | Results and tomorrow's dashboard name different next steps | Not yet reproduced | Open → 7.5.5 | |
| A13 | No useful path when a skill's kept-back question is used up | Not yet reproduced | Open → 7.5.5 | |
| A14 | One cache miss reads every revision of every stored item | **Confirmed in code.** Not measured | Open → 7.5.6 | `lib/course/content/live.ts` |
| A15 | Course pages are remembered for a day after a record changes | **Confirmed.** 86,400 s in `lib/course/server.ts`. Met in practice: records seeded after the site starts don't show | Worked round for a rehearsal (cache cleared on start, and the preflight says to restart). Open → 7.5.6 | |
| A16 | The chapter page is sparse and repeats itself | **Confirmed.** Two links to the same lesson, and no word on what it is for | **Fixed** for a chapter with one written lesson: the lesson's own opening question as its purpose, one button, and the five section links. The chapter's address is unchanged. The purpose line is the lesson's draft text, so it is reviewed with the lesson | `[chapter]/page.tsx`. Browser: one invitation and five section links at 1440 and 390 |
| A17 | No spending limit or cost record for paid AI drafting | **Confirmed in code.** No budget or cost field in `draft-types.ts` or `drafts.ts` | Open → 7.5.6. Paid drafting stays off | |
| A18 | Two explanations overstate what the physics says | **Confirmed** by reading both | **Drafted. Requires human verification.** The opening asks whether the reversing car is getting nearer, and whether it could end up behind. The notes contrast two positions with one velocity. The top of the flight is explained by the weight that still acts, and "would hang there" is gone | `lessons/physics-9702-2-1.r2.ts`. `lesson-revision-2.test.ts`: "audit A18", 4 tests |
| A19 | Papers and flashcards links lead into the wider library | **Confirmed.** The only deck is on Waves, and neither library page offered a way back | **Partly fixed. The rest is intentionally deferred.** The labels stay honest ("not sorted by topic"), and the library now shows "Back to your notes" when the link that opened it names a course page on this site, and only then. No deck is matched to 2.1 and none was made: the guards that would show one need an approved outline, and there is none. A matched deck, and the test of withdrawing one, wait for a verified mapping | `lib/course/return.ts`, `ReturnLink.tsx`, `extras.ts`, `LessonFooter.tsx`. `return.test.ts`, `discovery.test.tsx`; the guards are in `server.db.test.ts`. Browser: back link shown, and refused for four made-up addresses |
| A20 | A unit choice may be lost on reload after a rejected number | **Confirmed, with its cause.** While a rejected answer was still away being checked, anything typed or chosen was silently dropped. Saving and reloading were never at fault | **Fixed.** What can't be marked is refused in the browser, so nothing is sent. A real answer being marked is visibly held | `lib/course/practice/unmarkable.ts`, `components/practice/usePracticeSession.ts`, `Answer.tsx`, `Question.tsx`. 6 tests. Browser: 12 of 12, red before the fix |

## Open decisions for the owner

None of these is made here. Each has a recommendation.

1. **Production identifies people to the analytics provider by email address, and sends their name.** This phase left production exactly as it was, because the plan says to confirm existing reporting with its owner first. Recommended: identify by the account's own ID, and send no name or email.
2. **The site has no consent mechanism** for analytics. Recommended: decide before any beta whether pilot pages need one, or report nothing about pilot participants.
3. **The provider's own project settings** (session replay, automatic capture) can't be seen from the code. Recommended: the owner checks them in the provider's dashboard and records the result here.
4. **A participant's phone.** The old `-H 0.0.0.0` step is withdrawn. Recommended: hold the phone cohort until an isolated network is arranged, or use a supervised device.
5. **Consent, guardian permission, who may remove a participant's work, and how long it is kept.** Suggestions are in the [rehearsal guide](physics-phase-7-5-rehearsal.md). Must be decided before recruiting.
6. **The sign-in provider's development instance** is contacted on every page and learns the first page address a browser opens. Recommended: accept for an internal rehearsal with guests only, and say so in the consent wording.
7. **The marking policy needs a teacher's signature.** Seven questions are written out for them in the [teacher review](../audits/physics-phase-7-5-teacher-review.md): nearest rounding, ties, extra figures, the value of g, graph readings, the reply to a near miss, and revision 1. Recommended: appoint the reviewer before 7.5.3's content changes are approved, so one person signs both.
8. **Revision 1 of the 22 typed-number questions** still marks by the old range if a set saved before the change is finished. No student has such a set. Recommended: have staff withdraw revision 1 before any student is invited, once the reviewer agrees. A database that already holds a staff copy of one of these questions keeps serving the old rule until staff save a new revision: `pnpm pilot:preflight` now fails and names them.

9. **Who may review.** The site lets any head or admin who didn't write a version approve it, and calls that "reviewed by someone who didn't write it". It can't know whether that person teaches Physics. Recommended: the owner names the reviewer in the [teacher review](../audits/physics-phase-7-5-teacher-review.md), and only that person approves pilot content.
10. **A shared worked example.** 2.1.5 uses the same example as 2.1.3. It is the one gap revision 2 leaves. Recommended: the reviewer either records why it serves both points, on the section's review page, or asks for a second example.
11. **Which revision of the lesson a reviewer reads.** Revision 2 is what the pilot now shows. Revision 1 is kept and can be restored from the review page. Recommended: review revision 2, and say in the [teacher review](../audits/physics-phase-7-5-teacher-review.md) if any part of revision 1 was better.

## Risks

- A rehearsal proves the mechanics, not the teaching. Until a teacher signs the marking policy and A02 closes, a student could be taught or marked wrongly.
- The new rule is stricter. An answer a mark scheme would accept could now be marked wrong, most likely one worked with g = 9.8 or 10, or rounded part-way. No test can settle that: it is question 4 for the reviewer.
- Production reporting was not changed, so the personal-data part of A03 still applies to the live site.
- All browser evidence is from headless Chromium on one computer. Nothing was run on a physical phone, so the A20 fix has not been tried with a phone keyboard.
- Revision 2 and the new question were written by the same process as the first drafts, and no teacher has read them. They answer the audit's words, which is not the same as being right. Eight questions for the reviewer are written out.
- A task done on paper leaves no trace, so nothing shows whether a student did it. That is deliberate (nothing private is collected, and nothing unmarked can clear an idea), and it means only a teacher watching can tell.
- "Reviewed" in the site means two different people, not a qualified one. If the owner approves the drafts without a teacher, the count will rise and mean less than it says. The coverage page says so in words.
- The look-alike check compares wording and graph shapes. It finds the pair the audit's reasoning points to and no other in the 50, but it can miss a reskin that is reworded and redrawn. A reviewer solving each question is the real check.
- The fixture's two students are records only. Real sign-in paths are still unproven (A05).
- The Home tile for Physics names Cambridge 9702 while the pilot is on. A student of another board has to notice that and use "Community resources". That is fine for a supervised 9702 pilot and wrong for a wider release.
- The chapter page's purpose line and the Home tile were judged by eye in screenshots. Whether a student finds the lesson faster is a question for the beta, not answered here.
- At 200% zoom on a 390 px phone the toolbar fits, but the site's header and the answer boxes of some questions run off the side. That was so before this phase and is not fixed.

## Handoff: start of 7.5.5

Next is **7.5.5, returning students, identity and recovery** (A05, A07, A12, A13). Branch from `feat/physics-7-5-4-discovery-reading`.

1. Read plan section 7.5.5. Reproduce A07, A12 and A13 in a browser first, with the test clock (`ralevel_test_days` cookie) for a later day.
2. One wording everywhere a guest's work is described: "These answers stay in this browser. Sign in to save future work across devices." Guest work is never copied to an account.
3. One next step, the same on the results page and on tomorrow's dashboard, with its scope ("Review sign of acceleration", then "3 other ideas due").
4. When an idea's kept-back question is used up: the worked step, a repeat that is labelled as one, and the idea stays open. Show staff the shortage.
5. The account matrix needs two real test accounts from the owner. Until then: synthetic accounts in the database suite, and say so.
6. Day +1, midnight and a time-zone change, as tests.
7. The audit's "Dashboard counts 32 lessons" (A06) was not looked at in 7.5.4. The dashboard counts every published lesson of the course (`Dashboard.tsx`, `SubjectEvidence`). Check it, and tell older notes apart there too (`interactive` on each topic in `lib/course/view.ts`).
8. The fixture is version 3, fingerprint 157ed5f79fd19ddf. Browser scripts for 7.5.4 were `journey54.mjs` (80 checks) and `a11y54.mjs` (16).
