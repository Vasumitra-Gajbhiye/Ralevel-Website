# Physics 9702 Phase 7.5 · make a supervised trial trustworthy

Status **proposed, awaiting owner review**. This plan authorises no deployment, migration, production read, student contact or application changes. Base evidence [Phase 7 audit](../audits/physics-phase-7-audit.md), merged main 309ebb7. Read AGENTS.md, CLAUDE.md, the [phase plan](physics-9702.md), [page specifications](physics-9702-pages.md), [quality contract](physics-9702-quality.md) and [Phase 7 handoff](physics-9702-kinematics.md) before implementation. Recheck current branch and PRs. Use one small branch and draft PR per numbered outcome. Keep audit screenshots as historical evidence.

**Exit** — a 2027 Cambridge AS student can find 2.1 on a phone, distinguish gradient from area, correct an error on a genuinely different question and recover the right task the next day. Staff can demonstrate which revision taught and marked it, without exposing personal data. No new subject, second edition, whole-course redesign, custom grading model, new scheduling system or public rollout.

Paths below are relative to apps/website/src. C means lib/course. P means components/practice. IDs reference the audit register.

## 7.5.1 · Reproducible, private rehearsal (A03–05)

Do this first. No human data in the fixture.

1. Trace instrumentation-client.ts at website root, lib/posthog-server.ts, lib/ensureUserData.ts, sign-in callbacks, resource submission and C/track.ts. Share one explicit environment and consent policy covering identify, capture, exception and replay. Default local/test to an inert transport. Keep development window events for QA. Ensure no name, email, typed response, answer label, feedback prose, full query, free text or private annotation enters pilot analytics. Avoid using hashes of email as pilot IDs. Review downstream provider configuration separately.
2. Use a test transport that records calls in memory. Test sign-in, new account, returning account, failed check, retry, logout, no consent, consent withdrawn and disabled analytics. Fail on external requests or personal fields. Confirm existing non-pilot telemetry with its owner before changing reporting outside the trial.
3. Add a fixture-only command guarded by explicit loopback, disposable database name and a test-only flag. Reuse Phase 0 safety checks. Never default to an environment database. Build only minimal 9702 published route metadata, one legacy neighbour, edition, relevant public library rows, glossary, a missing deck case and two synthetic account histories. No copied accounts. Run twice to verify idempotency. Assert course tree, topic, search and practice agree, including after a cold start. Seed before opening pages. Verify that an absent prerequisite reports which fixture is missing instead of silently yielding an empty trial.
4. Write a read-only preflight for route, year, effective lesson and question revisions, indexes, staff role availability, clock offset zero, disabled external capture, storage availability and separate browser profiles. Check the actual CourseItem overrides, not just seeds. Verify the local switch off returns ordinary pages and that a wrong year cannot expose draft material.
5. Document access, consent, local data custody, who can remove a participant, retention deadline, and how to verify deletion across device, outbox and disposable records. Decide these before recruitment. No index creation, destructive cleanup or migration in this PR. Document prerequisites needing separate permission. Never publish a development server or distribute its credentials.

**Evidence** — test transcript with two clean starts, two unique guest profiles, one negative preflight, no provider traffic and no real identifiers. Stop if a hook fails. Keep operation local if distribution is not approved.

## 7.5.2 · Marking contract (A01, A20)

Depends on 1 for end-to-end evidence. Start with failing pure tests in C/practice/__tests__. Inspect number.ts, units.ts, grade.ts, questions/types.ts, questions/physics-9702-2-1.ts, content/checks.ts and the staff schema together.

- Separate exact, precision-limited and measured answers. Model the quantity in its canonical unit and keep full precision until comparison. Have a Physics reviewer specify acceptable roundings, intermediate approximations and instrument resolution per question. For exact calculations compare to the correctly rounded expected value at the submitted precision or the unrounded value within floating-point error. Convert to the entered unit before determining decimal place. Explicitly specify tie handling, trailing zero ambiguity, exponent notation, negative quantities and zero. Do not silently reinterpret a different dimension.
- For measured graphs allow a justified reading range in the chosen units and document it in the editor. Never apply a blanket percentage across the bank. Keep malformed, contradictory and too-imprecise answers editable without consuming an attempt. Preserve valid-but-wrong units as diagnostic responses where the question offers them.
- Add the following fixtures to the pure grader, API and representative browser path. Values use the question's target unit. Table assumes the reviewer accepts standard nearest rounding.

|Seed suffix|Accept|Reject as inaccurate|
|---|---|---|
|cyclist-brakes|20, 20.25|20.55|
|kicked-ball|17, 17.3, 17.32|17.66|
|bench|1.01, 1.010 if rounded to 4 significant figures|1.014|
|return-time|14.7, 14.715|14.76|
|cyclist|5, 5.0, 5e0|5.05|
|stone-later|−4.62, -4.6|+4.62|

- Test all 22 numeric revisions at boundaries, supported alternative units, tiny perturbations, Unicode minus, scientific notation, zero, blanks and contradictory text/selector units. Require equivalent outcomes from preview, new session and inline check. Verify hint use and delayed clearance after wrong, invalid and correct submissions.
- Increment affected revisions and re-review. Keep pinned sessions reproducible. Use existing withdrawal and repair mechanisms for materially bad items. Never silently change historic scores. Regression for A20 in P/Answer and usePracticeSession — type abc, validate, replace with 2.00, choose unit, reload immediately and after debounce, disconnect and retry twice. One attempt, exact draft and choice order, no extra study day.

**Exit** — signed marking policy, five false positives reproduced before and absent after, no valid alternative rejected in the agreed matrix, withdrawal and idempotency tests pass.

## 7.5.3 · Prove the nine objectives (A02, A09, A10, A18)

Depends on 2. Split review controls and content corrections into separate PRs. No paid generation.

1. In C/content/coverage.ts and workflow.ts distinguish “written”, “reviewed” and “pilot ready”. Associate each point with its full explanation, example or figure, exact quick statement, inline check, two distinct ordinary items and at least one withheld transfer item. Do not count shared assets twice without reviewer rationale. Require a second qualified reviewer when the approver authored the same revision, or record an independent, version-linked review before allowing the pilot decision. Invalidate readiness on edits and withdrawal. Keep restore history. Test a missing quick statement, duplicate reskin, self-only approval, stale note and hidden question.
2. Supply the reviewer with the Cambridge syllabus and update linked in the audit. Ask them to solve each of the 50 stems without keys first. Compare units, signs, plausible distractors, conditions, alternative methods and worked values, then inspect phone renderings, table equivalents and glossary terms. Record decision, revision, source, reason and active reviewer minutes. Do not treat a run ID or automatic validation as a human credential.
3. In the lesson clarify that the reversing car first travels back towards its origin and may later pass it. Contrast the two positions with equal negative velocity. Explain the apex from continued gravitational acceleration. For 2.1.2 ask for a labelled sketch with rest and reversal. For 2.1.6 hide the next line and ask the learner to eliminate t from definitions, including a = 0 as a special case. For 2.1.8 hide the method before asking how to start and stop timing, define h, repeat, plot and evaluate a bias. Reveal existing worked steps and a short self-check. No auto-marking of writing or credit toward delayed clearance.
4. For 2.1.3 verify reserved transfer beyond changing signs or numbers. Ask for reasoning on a graph with a flat interval. Recheck angle depth, shared time, free-flight assumptions, uncertainty language, equation rendering, scales and text alternatives. Review every outgoing link in the lesson. If an asset fails, withhold it and recalculate actual availability.

**Exit** — 9/9 traceable, no unresolved serious reports, effective approved versions match learner views and rollback is demonstrated on disposable records. Record reviewer minutes per accepted outcome. If a reviewer is unavailable, stay in internal QA.

## 7.5.4 · Discovery and reading (A06, A11, A16, A19)

Can prototype after 1. Acceptance requires 3. Keep the pilot branch of navigation scoped to the correct edition. Avoid hardcoding a global 2.1 shortcut.

- **Home and Notes.** Keep the hero, search and shortcut order. In the pilot, a known Physics selection should open the matched course. For missing information present AS and full options once. Preserve access to the resource library through an explicit community link. On Notes show one course row above a lighter divided subject list. Preserve board, year and filter state on Back. Keep one exact-section resume, never a second dashboard.
- **Course.** Within the existing wrapper use a single pale cyan strip with stage, edition, scope “1 interactive topic” and title. Right-align one filled blue action on wide screens, full width below copy on phones. Priority explicit resume, then relevant pilot start. Keep official numeric syllabus order beneath. Distinguish legacy reading from reviewed coverage using words, not just colour. Do not count legacy records as interactive units. Place library, glossary, papers and all Physics decks after the main path. Chapter with one topic gets purpose, section links and one button. Keep chapter and legacy URLs.
- **Reader.** At 1024 and above retain 230–260px rail and 65–75 character prose measure. At 768 switch to sheet if the prose would be squeezed. At 390 and 320 use 16px side gutters and a single 44px minimum toolbar with “Sections”, “Notes”, “Quick”, “Practice”. If it does not fit with zoom, move location to its own wrapping row. Keep section heading in the document. Reuse slate type, white surface, cyan selection and blue action tokens. Body 16–18px with about 1.6 line height. Keep graph, prediction, table, units and feedback together. Do not add decorative cards or a sticky footer over inputs. Focus returns after Escape. Respect safe areas, scroll offsets and reduced motion.
- Keep mapping guards for flashcards. If no deck matches, keep only the labelled general link. Test a withdrawn link and validated return when a verified mapping is eventually supplied. No new deck required.

**Exit** — first lesson within three actions from Home or one search result. Test all five audit queries, keyboard arrows/Enter and touch, Back, explicit fragment over stored position, quick/full, save/undo, renamed and removed anchors. Compare all five viewport screenshots with audit evidence. Check 200% zoom, focus, contrast, screen-reader announcements, graph without dragging and one physical phone.

## 7.5.5 · Return, identity and recovery (A05, A07, A12, A13, A20)

Depends on 1–2, integrate with 4. Use lib/study/owner.ts, outbox, C/practice, P/Mistakes, PracticeResults and the current dashboard suggestion logic.

- Use “These answers stay in this browser. Sign in to save future work across devices.” Apply it consistently before sign-in and in guest results, saved sections and notebook. Never copy existing guest work automatically. Keep one primary action with scope, for example “Review sign of acceleration” followed by “3 other ideas due”. Use “Check 4 ideas” only if all four are available. Show why, next date and a quiet switch. Avoid attributing every error to the same cause.
- When variants run out, offer the exact worked step, allow an explicitly labelled repeat and keep the unresolved status. Expose the shortage to staff. Check first-attempt denominator separately from hints, skips, repeated, withdrawn and extra items.
- **Account matrix** — with authorised test users A and B, start guest work, sign into A, change profile/year, bookmark and submit, disconnect during another submit, sign out, enter B, reconnect and reload, then return to A on another browser. Verify no account sees another's draft, attempt, goal, saved anchor, session or suggestion. Check that guest data remains only in its original profile. Repeat with two tabs and duplicate requests. Inspect profile settings, streak, daily card goal, weekly study goal and due queue before and after practice-only activity.
- Simulate day +1, local midnight and a time-zone change. A hinted answer, immediate retry or same question never clears the task. A fresh correct unhinted answer does. Check due cards do not indefinitely suppress review. Use a real later day for participants.

**Exit** — record anonymised pass/fail evidence and open issues. A failed identity boundary blocks all affected modes. A trial restricted to guests must use a unique persistent profile per participant with no account handoff. Re-run the full matrix before enabling account testing.

## 7.5.6 · Minimum measurement and regression (A08, A14, A15, A17)

Depends on 1 and final UI paths. Start with an in-memory test sink and a manual observer sheet. Do not turn on live tracking for a local study.

- Extend C/track.ts and existing call sites. Common fields should be consented random cohort ID, visit, event ID, edition, topic, source, local day and guest/account class. Add set ID, coarse skill, eligible, fresh, hint, attempt class and outcome only where needed. Derive correction from the actual follow-up transition. Count a displayed recommendation once per visit and suggestion. Never send answers, labels, names, email, contact or identifying URLs. Separate QA and cohort streams. Deduplicate across reloads and tabs using stable event IDs.
- Add explicit read/unread, recommendation displayed, eligible due task, cleared task and active interval events. Propose 30-second idle cutoff and 15-second visible heartbeats. Stop on blur or hide, count only one active tab and cap final interval. Document the threshold as an operational choice. Verify hidden and idle minutes contribute zero. Reconstruct each metric from the audit table with a synthetic cohort including non-returners, retries and a censored last day.
- Before expansion, seed increasing revision histories and measure documents, bytes and latency of live.ts and record.ts. Scope body projection to missing served revisions. Compare cold and warm, after one edit and after restore. Time lesson and graph readiness on an equivalent build, slow connection and low-end phone. Separate dev compilation from transfer. Check HTML readability with scripts disabled. Verify course, search, deep link, session and card availability after publish/withdraw/restore. Keep paid drafting disabled pending a measured cost ceiling, cancellation and reconciliation test.

For each PR run pnpm lint, pnpm typecheck and pnpm test separately from dev regeneration. Run the DB-enabled website suite only with the disposable 27028/ralevel_test target verified first. Preserve existing contracts and hooks. Report skipped cases and screenshots. Test no unrelated Waves fallback, History and Physics anchors, signed-out navigation, legacy non-Physics routes, missing deck, no results, partial session and server failure. No product release is implied by passing tests.

## 7.5.7 · Moderated beta protocol

**Recruit 12 volunteers**, in waves of five and seven, through the team's normal consent process after readiness review. No outreach in this task. Cambridge AS 9702 sitting in 2027. Aim for four recently starting, four struggling with motion graphs and four confident revisers. Include at least six phone-first learners, both major phone platforms, one constrained connection and different familiarity with the site. Accommodate assistive technology. Avoid selecting only community power users. Use anonymous participant numbers. Obtain appropriate participant and guardian permissions through the team's process. Keep recruitment contacts separate. Do not record screens by default.

**Before each visit** confirm consent, edition and approved revision, unique clean profile, no external capture, zero clock offset and a real return arrangement. For a local trial use supervised devices with persistent profiles, including a phone via an approved isolated test arrangement. If this cannot be provided, hold the phone cohort. Never expose a developer server to the public. Run an internal dry run first.

**Script, day 0, about 20 minutes.** Say “We're testing the site. You can stop at any time. Say what you expect to happen. I'll stay quiet unless you're blocked.” Do not name buttons or provide search terms.

1. “Your Physics teacher has just covered a journey where the object turns round. Find something that would help you explain its velocity graph.” Start at Home. Observe first click, query, board repetition, wrong turns and time to the right section.
2. “Predict displacement and distance. What do the slope and shaded parts mean? Make a change that makes both distances equal.” Record the explanation before and after. If prompted to use a control, mark assisted.
3. “Try a question. If someone counted the backwards part as forwards, how would they find out what went wrong? Now try a different one.” Prefer a natural mistake. If none, use a separate scripted miss and exclude it from accuracy. Record whether they understand the feedback and can explain their new method.
4. “Keep this explanation for later. Leave halfway through a short set, reopen it and finish. Find what you saved. What will you do tomorrow?” Record saved section, reload, results interpretation, expected storage and next action. Have confident students write one derivation and describe a drop experiment without looking. Record teacher judgment separately.

**Day 1–2, 5–10 minutes.** Same profile, no deep link. “Show me what you would work on next. Try the follow-up and tell me why the answer changed.” Record dashboard choice, unassisted discovery, freshness, hints, correct answer and state change. Separate scheduled returns from voluntary repeats. On day 7 report voluntary meaningful actions separately from moderated visits. No guilt reminders, streak incentives or fabricated urgency.

**Observer sheet** — participant code, device class, prior familiarity, revision, independent/assisted/blocked per task, seconds to useful content, wrong destination, misconception before and after, first attempt, hint, return eligibility, fresh response outcome, save/restore, one friction quote stripped of identifiers and one proposed removal. After 90 seconds stuck offer a neutral prompt, log it as assistance. Stop on privacy exposure or dangerous marking/content defects. Record problems and retest evidence in the existing pilot study tool when authorised.

**Survey** — rate 1–5 for finding the right lesson, confidence explaining negative area, usefulness of feedback, readability and clarity of tomorrow's task. Ask “What did you think was saved?”, “What would you remove?”, “When would you choose your current revision resource instead?” and “Which step would you try again without help?” Compare confidence with demonstrated reasoning.

**Decision rule** — preserve first-five results even if fixes follow. Require ≥4/5 unaided on each original combined task (find and explain, recover and transfer, save and return for delayed work). Require zero unresolved critical marking, academic, privacy or blocked-journey defects. Record the three biggest observed problems by severity and frequency, fix and retest on wave two. Proposed additional gate ≥6/7 unaided per task in wave two. Require 9/9 teacher coverage, documented reviewer effort, reviewed eligible versus attempted follow-ups, honest raw outcomes and owner approval before Phase 8. If fewer than five authentic delayed attempts exist, gather more evidence within the cohort and state uncertainty. Do not turn a small scheduled sample into a retention claim. If the first gate fails, document the failed cohort and run a new explicit decision cycle after corrections. Never discard failed rows to turn the indicator green.

During beta prioritise observed A11–A15 and A18–A20 issues. A16 can wait. No paid automation before A17. A new paper workspace, more subjects, a weekly planner, gamification and an overhaul of the successful graph should wait for evidence.
