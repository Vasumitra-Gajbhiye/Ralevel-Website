# Implementation handoff · the Physics 2.1 learning experience

**Proposed work only · 23 December 2026.** Start with the [evidence and ranked issues](../audits/physics-student-experience-audit.md#ranked-issues). Use the [design, wireframes and draft microcopy](physics-learning-experience-redesign.md) for the intended interaction. This handoff implements no fixes and grants no publication, outreach, deployment, database or spending permission.

## Start the next session

Read the repository instructions, [original plan](physics-9702.md), [page contract](physics-9702-pages.md), [quality contract](physics-9702-quality.md), [remediation progress](physics-phase-7-5-remediation-progress.md) and [teacher record](../audits/physics-phase-7-5-teacher-review.md). Confirm the actual branch, merged dependencies and effective revisions. Evidence baseline is `0fe5097` on the remediation branch. An open PR is not a completed dependency. This is a product roadmap, not permission to start all phases.

**First engineering slice** is 01, which is independent of a teaching rewrite. Coordinate 00 with the owner immediately. Use one new branch and draft PR per reviewable outcome. Keep commits small with `vasumitragajbhiye20@gmail.com`, run all hooks and stop on a failing hook. Never push to main, merge, deploy, contact students, approve teaching, run migrations or start a paid provider job in this work. Follow the repository rules for separately authorised local testing. Use a running, approved, private rehearsal and isolated profiles. Never reset existing study work.

### Invariants across every slice

- The first use case is an anxious Cambridge AS 9702 learner trying to calculate displacement across a reversal. The return use case is doing a *different* question from the same idea on a later day. Preserve the current detailed reader, Quick and one practice engine. No forced signup, third mode, new progress score, generic course rebuild or extra subject.
- Course, stage, exam years, stable section and effective revision determine identity. Keep all five anchors, explicit edition, existing address helpers, old valid links, server-rendered explanations, glossary, reporting, saved sections, withdrawn handling and browser Back. Never grade from client-side answer keys or put solutions into the initial question payload.
- Preserve the first-answer denominator, choice order, flag, retry, hint, skip, invalid and withdrawal rules. A prediction, self-check or scroll is never a graded attempt. Pin old sessions. Never re-grade historic answers against a new revision. Keep practice independent of flashcard ratings, scheduling, streaks and goals.
- Preserve guest/account and owner isolation. Do not create a second store of attempts, put raw answers or user IDs in URLs, upload guests automatically or send additional telemetry. Reuse the existing failure, retry, disabled-storage and migration-free paths. Keep reports off by default for participant rehearsal.
- Before any teaching change, identify the effective version. Staff content may supersede file defaults. Preserve old revisions. Use reviewable new drafts through the existing content workflow, compare mobile and desktop, recheck all affected mappings and invalidate prior readiness. The teacher must review any changed prompt, answer, graph, example, hint, condition or teaching order. No editing old signed artefacts. Student eligibility and staff approval stay separate.

### Code map

Unless specified otherwise paths are under `apps/website/src`. In the phase table shorthand, **Reader** means `components/course/lesson/`, **Course UI** means `components/course/`, **Practice UI** means `components/practice/`, **Study UI** means `components/study/`, **Dashboard** means `app/(others)/dashboard/` and **Course** means `lib/course/`. Component filenames use `.tsx`, hooks generally `.ts`. Locate tests by basename in the corresponding `__tests__` folders. New browser cases below are requested tests, not claims about an existing end-to-end suite.

| Data or behaviour | Starting point |
|---|---|
| Current teaching | Course `lessons/physics-9702-2-1.r2.ts` applies changes to `lessons/physics-9702-2-1.ts`. `lessons/types.ts` defines text, formula, trap, steps, example, figure, motion graph and Quick. |
| Links and check placement | Course `editions/physics-9702-2025-2027.ts`, `catalogue.ts`, `questions/physics-9702-2-1.ts` checks and reserves, `questions/placed.ts`, `urls.ts` and `return.ts` |
| Review boundary | Course `content/coverage.ts`, `content/checks.ts`, `content/live.ts`, `content/workflow.ts`, Course UI `staff/EditorSection`, `staff/BodyView` and `staff/PhonePreview` |
| Reading | Reader `LessonReader`, `LessonBlocks`, `LessonPosition`, `LessonNotice`, `LessonBar`, `LessonRail`, Course `reading.ts`, `saved.ts` |
| Assessment | Practice UI `LessonCheck`, `Question`, `Answer`, `usePracticeSession`, `PracticeSession`, Course `practice/session.ts`, `pick.ts`, `grade.ts`, `follow-up.ts` and `notebook-types.ts` under `practice/` |
| Return | Study UI `ResumeStudy` and `StudyAccount`, `lib/study-dashboard.ts`, Dashboard `useStudyPlan` and `UpNext`, Practice UI `DueToday`, `Outcome`, `Mistakes` |

### Shared test and review contract

For each engineering PR run `pnpm lint`, `pnpm typecheck` and `pnpm test`. Record warnings, skips and any blocked checks separately. Run real DB tests only if separately authorised against the verified disposable test target. Leave the rehearsal server and study history alone. Use the existing browser test facilities or an external isolated Playwright run. Keep screenshot comparisons in the PR. Include 320 × 640, 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900 where the surface changes. Test keyboard and reduced motion at minimum. Repeat changed critical interactions at 200% zoom and with a physical phone and screen reader before claiming accessibility. Include slow hydration and unavailable feedback where relevant. Document any unavailable devices.

**Owner review** below means personal product or operational review before accepting that outcome. Ordinary code review still applies. A “no” never waives teacher review. For rollback, revert the narrow UI change and keep old routes and data readable. For teaching rollback use the existing reviewed restore/withdraw process, reconcile the served manifest and pause affected study. No silent downgrade or deletion.

## 00 · Separate rehearsal from clearance

**SAFE-01, SAFE-02 · Human decision · no dependencies · owner review required.** A browser can be ready while no teaching is independently verified. Prevent that from becoming an invitation.

- Use [teacher pack](../audits/physics-phase-7-5-teacher-review.md), [rehearsal guide](physics-phase-7-5-rehearsal.md), [beta protocol](../audits/physics-phase-7-5-beta-protocol.md), `lib/physics9702/rehearsal` and website `scripts/physics9702`. Reconcile the served version list to the draft baseline of five sections and 51 questions. Teacher solves independently before comparing keys, resolves seven marking questions, shared examples, experiment wording, written rubrics and the conditional acceleration issue in 04. Keep reviewer time and revision evidence. Re-open review when a later slice changes material.
- Owner names the operator, decides participant/guardian consent, disclosure of third-party requests, withdrawal, deletion drill, retention dates, storage of codes and observer sheets, supervision and device access. Use persistent isolated profiles, guest-only and reports off. Preserve direct route blocks, staff separation and all existing preflight checks.
- **Automated evidence** — inspect `student-gate.test.ts`, `checks.test.ts`, `session.test.ts` and the existing manifest comparison. A changed version, missing review, wrong clock or inappropriate profile must still fail its respective gate. Only run the appropriate read-only gate against an explicitly authorised local rehearsal.
- **Manual / acceptance** — two independent internal dry runs on actual desktop and intended phone setup, no accidental identity entry or disclosure, no shared profile, review list matches served pages, withdrawal demonstrable, normal clock. Written go/no-go by owner after all release conditions. This work can proceed alongside internal UI fixes.

## 01 · Stop directing rehearsal guests to closed sign-in

**BUG-02 · S · independent · owner review no for the scoped fix, yes for policy.** The Dashboard link produced a 403. Mobile also exposed Sign up.

- Reuse `pageAccountsClosed` from `lib/physics9702/rehearsal/session.ts` following the pattern in `GuestNote`. Inspect Dashboard `Dashboard`, `components/site/Navigation` and `NavigationMobileOverlay`, including the appended mobile menu entry and empty Flashcards sentence. Check initial and hydrated states. Hide account CTAs only in closed rehearsal. Use one line “Your study work stays in this browser.” Avoid promises about flashcard scheduling when unavailable.
- **Keep** `proxy.ts` protections, enabled-account destinations and public navigation. Never infer permission from UI state.
- **Automate** closed/open × guest/account render cases, mobile menu items and route guards. Assert no `/sign-in` or `/sign-up` actions in scoped guest surfaces, ordinary account links unchanged.
- **Manual / acceptance** — follow Home → Dashboard → menu and empty cards at desktop and 320/390. No dead-end offer. Verify the local direct-route block still holds. No real sign-in needed.

## 02 · Make saved destinations land on the bookmark

**BUG-03 · S/M · independent · owner review no.** The success toast navigates to a list that renders off screen.

- Inspect Course UI `SaveSection`, `SavedSections`, `useSavedSections`, Reader `LessonRail` and Dashboard `Dashboard`. Resolve `#saved` after the correct owner's saved data and list are ready. Scroll once after layout to the group or newly saved row, ensure visible and focus by keyboard. Where needed use a scoped, transient requested item reference. Keep generic `#saved` working. Expand “Show all” only for an actual off-list target. Cancel pending movement on deliberate user scroll, navigation or owner change.
- **Keep** bookmark identity, existing toast, explicit removal, fallback for renamed/removed sections, enabled-account isolation and no automatic data transfer.
- **Automate** `saved.test.ts` plus delayed hydration, >3 entries, direct hash, same-page navigation, deleted target, empty state and duplicate focus prevention. Assert the actual row is below fixed chrome and above the fold when space allows.
- **Manual / acceptance** — save Motion graphs on 390, save Equations too, tap Open, then reload. Both names are discoverable, the requested row is visible and tapping returns to the correct heading. Repeat desktop via Saved sections and 320 via sheet. [Before](../audits/student-ux/83-toast.png).

## 03 · Deliver the promised worked steps

**BUG-01 · S/M · independent · owner review no.** The outer answer disclosure opens while the worked steps remain hidden.

- Practice UI `PracticeResults.showSolution`, `Question`, Course `practice/keep-in-view.ts`. Carry an explicit targeted request keyed by session and question revision into the review row. Open the row, fetch feedback through the current hook, then open the nested solution and move focus to its labelled summary or heading. Scroll to the steps, not the top of the answer list. Respect user interruption, explicit close, reduced motion and late panels. Retain a retry on failure. Clear the request after fulfilment or navigation.
- **Keep** ordinary row disclosure, current explanation tracking, no answer leakage, no double marking or re-fetch loop. Avoid a generic first-`details` selector.
- **Automate** extend `keep-in-view.test.ts` and `next-step.test.tsx` with a real DOM/browser test. Delay feedback, switch rows mid-load, reject once, retry, unmount, and verify normal manual openings stay manual.
- **Manual / acceptance** — desktop mixed results and phone 0/3 with long question. Activate once with Enter and touch. Both disclosures open, step 1 is visible without another activation, not obscured by either bar. Cancel movement if user intervenes. [Closed before](../audits/student-ux/75-row.png) · [actual destination](../audits/student-ux/77-open.png).

## 04 · Correct the two explanations that lose their assumptions

**EDU-01, EDU-02 · M · independent internal work, 00 for review · owner review yes for the interaction.** Split 04a and 04b into separate PRs.

**04a · Explorer.** Reader `MotionGraphExplorer`, `MotionPrediction`, `MotionReadings` and Course `motion-graph.ts`. Separate prediction snapshot, live tuple and optional comparison. Show original verdict only while that graph is current, otherwise label the original briefly. Key the experiment to the validated start and duration. If they change, switch to free exploration and offer restore. Re-enter the correct explanation on a full reset. Keep signed area versus magnitude, tables, keyboard, focus and one settled live announcement. Predictions stay unrecorded.

- **Automate** `motion-graph.test.ts` plus interaction tests for answer 10, 8 and skip. (+6,−2,4) yields −2, +8, 10. (+6,0,4) yields −1.5, +12, 12. (−2,0,4) yields +0.5, −4, 4. Include start 0, constant negative, duration change, compare and restore. No stale instruction or contradictory live verdict.
- **Manual / acceptance** — at 1440 and 390 use two end increments, Always backwards, then end 0. Identify which graph every sentence describes. Update works for drag, arrows and direct adjustment. [Failure](../audits/student-ux/17-negative.png).

**04b · Instantaneous signs.** Teacher reviews `p21-train-sign` in Course `questions/physics-9702-2-1.ts` and effective content. Constrain future velocities to a stated constant acceleration interval or teach the instantaneous sign relationship alone. Reconcile every distractor, reply and solution, leave the old session reproducible and submit a new candidate revision if changed.

- **Automate** `bank.test.ts` and content checks for new and pinned versions. Keep the correct choice and scoring policy unless teacher directs a separate reviewed correction.
- **Manual / acceptance** — compare phone and desktop word wrapping, prompt, “moving backwards and slowing down” reply and steps. Teacher can point to the stated assumption supporting each numerical step. No claim of approval in the PR.

## 05 · Keep graph cause and effect together

**VIS-01 · M · after 04a · owner review yes, inspect phone.** An end velocity change should remain understandable at every width.

- Reader `MotionGraphExplorer`, `MotionControl`, `VelocityTimeChart`, `LessonBar`. Reserve a stable position for the active control across changing descriptions. Expose the requested endpoint first. Leave alternate quantities and presets one disclosure away, with an immediate summary near the control if the chart is off screen. Derive sticky offsets from actual occupied header and section height. Do not cover tick labels. If insufficient space, use the local text result instead of sticking a large plot.
- **Keep** full range, ±, keyboard, reset, comparison, text descriptions and raw table. Avoid two live regions announcing the same change. Keep labels adjacent to values and visible at zoom.
- **Automate** all five viewports, 390 WebKit and reduced motion. Focus the end slider, increment twice at a fixed pointer position, check hit target and simultaneous visibility of endpoint and consequence. Include long negative labels, table open, comparison, resize and horizontal overflow checks.
- **Manual / acceptance** — repeat the [320](../audits/student-ux/slide-320.png) and [1024](../audits/student-ux/slide-1024.png) cases, landscape, 200% and native keyboard. No scroll hunt to discover which quantity changed.


## 06 · Close one signed-area learning loop

**FLOW-01, FLOW-02 · M · after 04a, integrate 05 · owner and teacher review yes.** This is the teaching prototype. Test it before generalising navigation.

- Use Reader `LessonReader`, `LessonBlocks.FullSection`, `MotionGraph` and Practice UI `LessonCheck`. Today `p21-robot` follows `starting-backwards`. The actual `motion-graph` block has no stable id in the base lesson. In a *new version* assign a validated id, or place a named area explanation immediately after the graph and attach the check there. Use the existing `after` mapping. Keep a valid fallback for earlier revisions whose target is absent. Do not silently reassign older versions or render two independent copies.
- Begin with local goal, low-stakes prediction and reveal. Show the optional two-triangle calculation from the [design](physics-learning-experience-redesign.md#worked-redesign--motion-graphs). Place the single robot check before the position comparison, scooter, matching and ramp tasks. Let “Try the robot graph” open that exact inline check and move focus, or show it directly. The fallback without JavaScript still exposes the prompt. Preserve `#gradient-and-area`, `#area-with-signs` and `#starting-backwards` destinations and ensure the target content still matches the linked explanation. Keep `p21-robot-route` separate. It tests matching. `p21-shuttle` remains withheld for delayed use.
- **Automate** `lessons.test.ts`, `lesson-revision-2.test.ts` as historical regression, new revision checks, `anchors.test.ts`, `coverage.test.ts`, `bank.test.ts`, `pick.test.ts`. For every served combination assert exactly one robot instance, accessible order before the next goal, no reserve in ordinary study, no solutions in initial payload, saved attempts restored after reorder. Include missing and withdrawn variants. Check content editor preview against the actual flow.
- **Manual / acceptance** — desktop and phone, answer 10 m, explain 9 − 1, change final velocity to zero, try the independent robot from the reveal with at most one deliberate action. Cases −1, 6, 8 and 10 m use the correct targeted explanation. First prediction causes no notebook item. Miss on the robot creates one. A prior answer shows feedback or an honest alternate, never a fresh score on the same attempt. Keep deeper work within reach via Sections. Measure distance from graph to matching check against 4,994 px from the *section top* at 390 in the baseline. Success is adjacency and reachability, not a pixel quota.

## 07 · Return to the exact question after reading

**FLOW-03 · M · independent of content edits, retest after 06 · owner review yes for return wording.** A learner who asks for help should not have to scroll to the end or reconstruct the set.

- Practice UI `Question` explanation links, `PracticeSession`, `PracticeResults`, Reader `LessonNotice` and `LessonPosition`, Course UI `ReturnLink` and `LessonFooter`, Course `practice/urls.ts`, `practice/session.ts`, `return.ts`. Resolve a trusted local session and its pinned item, surface “Return to question 2 of 5” beside the linked block. Preserve purpose after refresh via an owner-scoped, validated internal reference where needed. Reuse session URL helpers. Do not accept external return URLs, attempt contents or client-chosen owner IDs.
- Make the results link explicit. For a single focus, “Back to Motion graphs” opens its section. For mixed work offer the originating lesson or linked miss by name. Keep last intentional reading separate from transient visits to a feedback anchor. Check current `LessonPosition` behaviour for block fragments being replaced by section fragments. Select the deep target after content settles without rewriting it on initial layout. Avoid a growing scroll-history stack.
- **Keep** ordinary deep links free of a stale return bar, reading resume for unrelated study, pinned question/answer order, draft, flag and hint state. Expired, withdrawn, unrelated or inaccessible session → safe topic or notebook with accurate wording.
- **Automate** `return.test.ts`, `urls.test.ts`, `quiet-address.test.ts`, `reading.test.ts`, `session.test.ts`. Browser checks for Back, reload, two tabs, signed-out owner change with fixtures, invalid target, Quick transition, completed and withdrawn variants. Verify the submitted item count is unchanged.
- **Manual / acceptance** — on phone and desktop, flag train Q1, miss, open negative acceleration, return without scrolling past the swimmer. The submitted answer is still locked and flag retained. A focused three-item set returns to that section. No new session or duplicate submission.

## 08 · Restore one coherent next action

**FLOW-04 · M · after 07 for combined return tests · owner review yes.** Home omits the set. Dashboard can show a different priority when notebook data arrives late.

- `app/(home)/page.tsx`, Study UI `ResumeStudy`, Practice UI `DueToday`, Dashboard `useStudyPlan`, `Dashboard`, `UpNext`, `lib/study-dashboard.ts`. Reuse a shared projection of the existing eligibility logic. Show one task, not a second dashboard. An actual unfinished set outranks a reading link. Keep the existing overdue, due card and task-switch policy. Keep due alternatives named and actionable if an already displayed CTA must stay fixed. Prevent prefetch from opening a set.
- Preserve manual “Show something else”, time-zone rules, flags and skipped items, availability fallback and loading failure. Show the main denominator excluding extras. Display “saved” only on actual confirmation. Use the existing storage/sync events, and avoid treating an older local snapshot as authoritative after owner change.
- **Automate** `study-dashboard.test.ts`, `session.test.ts`, `notebook-types.test.ts`, `track.test.ts` and component renders. Test delayed notebook on either side of the 2.5-second wait, interaction during load, two ideas due, previous unfinished set, no due work, stale session, failed retrieval and return after day change. One recommendation impression per existing definition.
- **Manual / acceptance** — answer two plus one extra, select Q3, leave to Home, refresh, go to Dashboard, compare. Both offer 2/5 and recover the draft. After finishing, neither resumes a completed set. On day +1 with late data, count and actual opened review agree. No visible button changes destination after focus. Repeat at 320 and 1440.

## 09 · Turn results into a clear stop or next step

**FLOW-07, TRY-01 · S then M · after 03 and 08 · owner review yes.** Separate reliable outcome wording from the experimental recovery interaction.

- **09a.** Practice UI `Question`, `Outcome`, `Mistakes`, `PracticeResults` and `useNotebook`. Explain hint effect before use in a due review and why a correct hinted response is still open. Derive from the actual follow-up transition, not the colour of the last feedback or a guess from % correct. Show the relevant date per idea and distinguish exhausted/no-fresh cases. After 0/3 put one method step above another full set, retain the honest score. After 3/3 offer a low-pressure finish. Never imply a new item is available when only repeats exist.
- **09b, trial only.** After two misses on the same skill, offer one teacher-reviewed, optional smaller comparison, using the [trolley example](../audits/student-ux/36-twice.png) or signed-area step. Show only if appropriate reviewed content exists. Reuse the current explanation and preserve the independent retry. Do not store an emotional label, change denominators, silently add a question or clear a task.
- **Automate** `next-step.test.tsx`, `follow-up.test.ts`, `notebook-events.test.ts` and `notebook-types.test.ts`. Fixtures for skipped, extra, repeated, withdrawn, hinted delayed success, later fresh success, no available reserve and mixed outcomes. The recovery step writes no attempt.
- **Manual / acceptance** — on desktop and at 390, miss train and trolley, recover or decline, finish. In an isolated approved rehearsal only, advance one day with the local control supplied by the owner. Get one fresh right without hint and one right with hint. Verify exactly one clears and one is explained on results and notebook. Use Back to today even on failure and verify normal time on rehearsal check. Participant visits use actual later dates. Test 09b against unprompted recovery before expanding it.

## 10 · Find a concept in ordinary words and revise it quickly

**FLOW-05, FLOW-06 · two S/M slices · discovery independent, focused revision after 07 · owner review yes for quick layout and terminology.**

- **10a.** Course `editions/physics-9702-2025-2027.ts`, `catalogue.ts`, `lib/study-catalogue.ts` and Study UI `StudySearch`. Add reviewed phrases for changing direction and reversal to the correct section. Show distinguishing purpose beside similar hits. Keep qualification, course, edition, subject and published availability filters. Avoid app-wide fuzzy expansion or recording raw queries.
- **10b.** Reader `LessonBlocks.QuickSectionBody`, `LessonBar`, `LessonReader`, Course `lessons/types.ts`, Practice UI `PracticeLink`, `PracticeSetup` and Course `practice/urls.ts`. Keep the two current reading views. One reviewed visual reference beside the relevant Quick relationship, visible applicability conditions, one recall prompt. Use an existing accessible figure or static graph renderer, unique SVG ids and a textual alternative. Avoid rendering answers to a recall task in its figure. Add a section-specific CTA backed by actual eligible count and `startHref`. If availability is unknown, label it “Choose practice” and preselect focus. Preserve ordinary Practice setup. Never auto-start by prefetch.
- **Automate** `study-catalogue.test.ts`, `discovery.test.tsx`, `addresses.test.ts`, `view.test.ts` and `pick.test.ts`. Run all audit terms plus unrelated queries. Test editions, repeated sets, empty, one/two available, reserve exclusions, unavailable figures and explicit anchors across Quick/full. Validate references in staff preview before enabling new metadata.
- **Manual / acceptance** — keyboard and touch search “changing direction”. Confirm “9702 past papers” and “Physics questions” still lead to appropriate routes. At 320/390, locate a missing-variable equation, read its condition, open explanation, return and start the advertised short focus. At desktop check formulae and figure do not displace recall unnecessarily. Actual set count and focus must match.

## 11 · Extend section structure only after the graph trial

**FLOW-02, EDU-03 · M per outcome · after 06 and owner review of observed use · owner and teacher review yes.** Do not rewrite 2.1 in one PR.

- **11a, structure.** Reader `LessonReader`, `LessonBlocks`, `LessonRail`, `LessonBar`, `LessonPosition`, Course UI `MarkAsRead` and `LessonFooter`. Derive task boundaries from reviewed stable block references. Use small optional metadata only where required. Fallback to today’s reader if absent. Add one scope line, location such as “2 of 5”, directional next link and pause point per goal. Show evidence-backed check counts separately from position. A section number is never a completion percentage. Store no second answer history. If a finer resume key is needed, validate it against the active revision and owner and degrade to the parent on stale links.
- **11b–e, one section per PR.** Follow the [section sequence](physics-learning-experience-redesign.md#the-rest-of-21-in-teaching-order). Describing → swimmer beside walk. Equations → car before one consolidated chooser, paper derivation intact. Free fall → apex prediction before explanation, method separated from data and bias. Two directions → marbles before the answer, time before components. Use Course UI `figures`, the versioned lesson and question placement table, staff editor and preview. Keep all legacy anchors and linked explanations or supply a tested mapping. Never mutate old drafts in place to make tests pass.
- **Keep** nine outcomes, 11 distinct checks, seven worked examples and three write-first tasks as the baseline. Add an independently reviewed example for 2.1.5 only if the teacher chooses it. Keep all formula conditions, derivations, signs, sample-data labels and paper comparisons. Quick recall is not an assessment. Keep final read/unread reversible and return to the reversal question.
- **Automate** `lessons.test.ts`, `write-first.test.tsx`, `write-first.test.ts`, `coverage.test.ts`, `reading.test.ts`, `read-marks.test.ts` and new per-version order assertions. Test no duplicate IDs or controls, no answer revealed before the intended check, no automatic marking, unsupported metadata fallback and equal order in preview. Check accessibility tree and printed/no-script reading.
- **Manual / acceptance** — use each deep link at desktop and mobile. Name the goal, do one check, pause, restore, explain the next task. Confirm a reviser can bypass any prompt, find a proof and get back. At 320 open every solution and inspect axes, formulae, legends and units. Collect student timing before displaying estimates.

## 12 · Reduce secondary visual competition

**VIS-02 · S · after feedback on 08 and 11 · owner review yes for the resource hierarchy.**

- Dashboard `Dashboard`, Study UI `SubjectsSection`, Course UI `LessonFooter` and `CourseExtras`. Distinguish pinning a studied subject from adding a new one. Keep all-deck navigation at course/library level. Remove it from the lesson-end decision group while no relevant mapping exists. Preserve return helpers, general library, real deck availability and subject choice.
- **Automate** `study-dashboard.test.ts`, `study-dashboard-subject.test.ts`, `return.test.ts`, `discovery.test.tsx`. Cover saved vs actively studied subjects, absent/withdrawn associations and non-pilot routes.
- **Manual / acceptance** — at 390 and 1440 a learner who studied Physics can tell how to pin it. A Kinematics reader is never led to believe Wave basics is related. Generic cards, existing progress, previous lesson and community routes remain available.

## Sequencing and release evidence

| Review point | Required evidence | Stop or proceed |
|---|---|---|
| Internal repair | 01–05 before/after repros and verified marking decisions, no content release | Stop on incorrect teaching, lost evidence or identity issue. Fix and rerun. |
| Minimal learning path | 06 graph pilot and 07–08 recovery on actual devices. Trial only the smallest approved changes needed. | Owner checks the graph and navigation. Any changed academic material returns to 00. |
| Invitation | All 00 prerequisites, teacher and privacy clearance, internal journey test, no unresolved critical issue | Written decision by owner. No automatic recruitment. |
| First five | Retain raw unaided/assisted/blocked outcomes. Record first useful explanation, method on a new problem, what was saved, and where help was needed. | Apply protocol per combined task. Preserve failures and fix the three most consequential observed problems. |
| Next seven | Verify fixes, include both phone platforms, collect honest delayed attempts and how many were eligible. | Apply pre-agreed protocol. Keep scheduled return separate from voluntary return. No automatic Phase 8. |

Every PR ends with changed routes, issue IDs, versions, screenshots, owner decisions still needed, commands run, warnings and skips, how to revert, and the next smallest unblocked outcome. If a student can explain the signed area, solve a new case and return without help, resist adding screens merely to increase time spent.
