# Physics 9702 Phase 7.5 · progress

Live tracker for the [Phase 7.5 plan](physics-phase-7-5.md), which answers the [Phase 7 audit](../audits/physics-phase-7-audit.md). Update it in every Phase 7.5 pull request. Evidence is in the [verification report](../audits/physics-phase-7-5-verification.md).

Last updated 22 December 2026, at the end of 7.5.1.

**Where things stand.** Student invitations: **no go.** The marking faults (A01) and the absence of any qualified review (A02) are both still open. No student has used the pilot and no teacher has reviewed it. Phase 8 has not been started.

## Phases

| Phase | Findings | Status | Pull request |
|---|---|---|---|
| 7.5.1 Reproducible, private rehearsal | A03, A04, A05 (part) | **Done, in review** | [#62](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/62), draft, not merged |
| 7.5.2 Numerical marking contract | A01, A20 | **Next.** Not started | |
| 7.5.3 Academic coverage and independent review controls | A02, A09, A10, A18 | Not started. Needs a qualified reviewer | |
| 7.5.4 Discovery, navigation and reading | A06, A11, A16, A19 | Not started | |
| 7.5.5 Returning students, identity and recovery | A05, A07, A12, A13 | Not started. Needs the owner's test accounts | |
| 7.5.6 Measurement, reliability and regression | A08, A14, A15, A17 | Not started | |
| 7.5.7 Moderated student beta preparation | | Not started. No student contacted | |

## Findings

Classification is one of: Confirmed, Already fixed, Incorrect, Partially applicable, Requires human verification, Intentionally deferred. "Confirmed" means reproduced in this work, and says how. A finding not yet reproduced says so: it is taken from the audit until its phase starts, where reproducing it is the first step.

No audit finding has been found to be incorrect so far. One was wider than reported (A03).

| ID | Finding, in short | Classification | Status | Evidence, files and tests |
|---|---|---|---|---|
| A01 | Five wrong numerical answers are marked right | **Confirmed.** All five reproduced through the real `grade()` | Open → 7.5.2 | Verification report. `lib/course/practice/grade.ts`, `number.ts` |
| A02 | No qualified review of the five sections or 50 questions | **Confirmed**, and **requires human verification** to close | Open → 7.5.3 | The preflight reports "5 of 5" and "50 of 50 are unreviewed drafts" on every run. Only a qualified Physics reviewer can close it |
| A03 | A local sign-in sends name and email to live analytics | **Confirmed, and wider than audited.** Four server callers, not one, and the live token is in the local env | **Fixed for local, test and rehearsal builds.** Production behaviour unchanged: see open decisions 1–3 | `lib/analytics/policy.ts`, `lib/posthog-server.ts`, `instrumentation-client.ts`, `next.config.mjs`. 34 tests. Browser runs: 0 analytics requests |
| A04 | An empty database gives an empty course and a 404, with nothing said | **Confirmed** | **Fixed for a rehearsal** by the fixture, the preflight and a cleared cache on start. The lesson still depends on a published topic record, by design. The day-long cache is A15 | `lib/physics9702/rehearsal/`, `pnpm pilot:*`. 61 tests. Two clean starts |
| A05 | Account separation and the deletion boundary are not certified | **Partially applicable** now, **requires human verification** for the rest | Part done. Two synthetic accounts and two guest profiles shown separate. Custody and deletion written down. **Open → 7.5.5:** real sign-in with two test accounts, switching accounts offline, restore on a second device | `fixture.db.test.ts`, browser runs, [rehearsal guide](physics-phase-7-5-rehearsal.md) |
| A06 | Home's Physics tile and the course page lead away from the pilot | Not yet reproduced. The audit's `course390.jpg` was viewed and agrees | Open → 7.5.4 | |
| A07 | "Sign in to keep them" suggests guest work will follow | **Confirmed in code.** The wording is in `components/practice/Mistakes.tsx`, and guest work is deliberately kept apart | Open → 7.5.5 | |
| A08 | Events can't tell a delayed success from a repeat | **Confirmed in code.** `practice_answer_checked` has no skill and no first or delayed class | Open → 7.5.6 | `lib/course/track.ts` |
| A09 | "Derive" and "describe" can be passed by recognition | Not yet reproduced. Needs a teacher's judgment | Open → 7.5.3 | |
| A10 | Coverage counts items, and a reviewer may approve their own work | Not yet reproduced | Open → 7.5.3 | |
| A11 | Cramped, truncated controls at 320 px | Not yet reproduced. The audit's `quick320.jpg` was viewed and agrees | Open → 7.5.4 | |
| A12 | Results and tomorrow's dashboard name different next steps | Not yet reproduced | Open → 7.5.5 | |
| A13 | No useful path when a skill's kept-back question is used up | Not yet reproduced | Open → 7.5.5 | |
| A14 | One cache miss reads every revision of every stored item | **Confirmed in code.** Not measured | Open → 7.5.6 | `lib/course/content/live.ts` |
| A15 | Course pages are remembered for a day after a record changes | **Confirmed.** 86,400 s in `lib/course/server.ts`. Met in practice: records seeded after the site starts don't show | Worked round for a rehearsal (cache cleared on start, and the preflight says to restart). Open → 7.5.6 | |
| A16 | The chapter page is sparse and repeats itself | Not yet reproduced | Open → 7.5.4 | |
| A17 | No spending limit or cost record for paid AI drafting | **Confirmed in code.** No budget or cost field in `draft-types.ts` or `drafts.ts` | Open → 7.5.6. Paid drafting stays off | |
| A18 | Two explanations overstate what the physics says | Not yet reproduced. **Requires human verification** by a teacher | Open → 7.5.3 | |
| A19 | Papers and flashcards links lead into the wider library | Not yet reproduced. The fixture keeps the "no Kinematics deck" case so it can be tested | Open → 7.5.4 | |
| A20 | A unit choice may be lost on reload after a rejected number | Not yet reproduced. The audit could not isolate it either | Open → 7.5.2 | |

## Open decisions for the owner

None of these is made here. Each has a recommendation.

1. **Production identifies people to the analytics provider by email address, and sends their name.** This phase left production exactly as it was, because the plan says to confirm existing reporting with its owner first. Recommended: identify by the account's own ID, and send no name or email.
2. **The site has no consent mechanism** for analytics. Recommended: decide before any beta whether pilot pages need one, or report nothing about pilot participants.
3. **The provider's own project settings** (session replay, automatic capture) can't be seen from the code. Recommended: the owner checks them in the provider's dashboard and records the result here.
4. **A participant's phone.** The old `-H 0.0.0.0` step is withdrawn. Recommended: hold the phone cohort until an isolated network is arranged, or use a supervised device.
5. **Consent, guardian permission, who may remove a participant's work, and how long it is kept.** Suggestions are in the [rehearsal guide](physics-phase-7-5-rehearsal.md). Must be decided before recruiting.
6. **The sign-in provider's development instance** is contacted on every page and learns the first page address a browser opens. Recommended: accept for an internal rehearsal with guests only, and say so in the consent wording.

## Risks

- A rehearsal proves the mechanics, not the teaching. Until A01 and A02 close, a student could be taught or marked wrongly.
- Production reporting was not changed, so the personal-data part of A03 still applies to the live site.
- All browser evidence is from headless Chromium on one computer. Nothing was run on a physical phone.
- The fixture's two students are records only. Real sign-in paths are still unproven (A05).

## Handoff: start of 7.5.2

Next is **7.5.2, the numerical marking contract** (A01, A20). Start a new branch from main once 7.5.1 is merged, or from this branch if it is not.

1. Read plan section 7.5.2 and the audit's marking notes (around line 154: what was confirmed is that the numbers pass, not what Cambridge would accept).
2. Write the failing regression tests first, through the real `grade()` with the expected unit: cyclist-brakes 20.25 must reject 20.55, kicked-ball 17.3205 must reject 17.66, bench 1.00964 must reject 1.014, return-time 14.715 must reject 14.76, and the cyclist's 5 must reject 5.05. Keep passing: valid roundings, scientific notation, a typed Unicode minus, negative and zero, matching units and equivalent conversions.
3. Read `lib/course/practice/grade.ts` and `number.ts` and every `tolerance` in `lib/course/questions/`. Decide the rule per question revision. Tolerances that stand for a measured range need a reason written beside them.
4. Never change a stored score. A changed rule is a new question revision, and old attempts keep the revision they were marked against.
5. A20: reproduce the lost unit after a rejected number in `components/practice/Answer` and `usePracticeSession` before changing anything.
6. Which roundings Cambridge would accept is a teacher's decision. Record it in the [teacher review](../audits/physics-phase-7-5-teacher-review.md) as waiting, and do not mark it reviewed.
7. Use `pnpm pilot:seed`, `pilot:preflight` and `pilot:dev` for all browser checks. The two synthetic histories are marked by the real rules, so check the seed's fingerprint and the expected follow-ups (A: 3 to check again, B: 1 cleared) still hold after the marking change. If they change, bump `FIXTURE_VERSION` and say why.
