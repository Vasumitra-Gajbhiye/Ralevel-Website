# Physics 9702 · Independent verification of Phase 7.5

**22 December 2026 · Hold student invitations. Continue internal guest QA and teacher review.** Overall **7/10** (was 6). Student beta readiness **4/10** (was 3). No approval to publish, expand to another topic or enable paid jobs.

I could find the right lesson from Home, get a useful explanation after a wrong prediction, save work and clear a mistake with a different question on the simulated next day. All five previously false positive marks now fail correctly. The most consequential remaining problems concern **what the team would certify, retain and count**. A guest can leave free text in the database after browser cleanup. A preflight pass allows entirely unapproved material and doesn't see open student reports. A QA browser was counted as a real participant. No qualified reviewer has approved any of the 51 questions or five sections.

## Scope and evidence

Audited the cumulative tree at [#71, 3fb4c7e](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/commit/3fb4c7eab7612cd5aaf8f3ccd983f2745fea26c0), compared with b8d2f38 (287 paths, +13,103/−613), and inspected the nine successive changes including intermediate behaviour. All nine were open drafts with four green checks apiece when checked. Local execution below is against the cumulative head. CI state is separate from my measurements.

Read in full the [original audit](physics-phase-7-audit.md), [implementation plan](../plans/physics-phase-7-5.md), [tracker](../plans/physics-phase-7-5-progress.md), [verification](physics-phase-7-5-verification.md), [teacher pack](physics-phase-7-5-teacher-review.md), [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md) and [protocol](physics-phase-7-5-beta-protocol.md). Below, paths starting with lib or app are relative to apps/website/src. B = browser observation, T = test or direct execution, S = source inspection, J = judgment. A pass is limited to the path exercised.

|Independent run|Outcome|
|---|---|
|pnpm lint|Passed, 25 warnings and zero errors. No claim that all warnings predate the stack.|
|pnpm typecheck|Passed website route generation and TypeScript, bot TypeScript.|
|pnpm test|Website 1,673 passed, 435 skipped. Bot 8 passed.|
|RUN_DB_TESTS=1 with MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test and pnpm --filter @ralevel/website exec vitest run|139 files, 2,108 passed in 67.07 s. Includes the previously skipped cases. Do not sum the two runs.|
|pnpm pilot:seed --db ralevel_pilot_ind75 --disposable, twice|Local memory service on 27028, separate from tests. Version 3 digest 157ed5f79fd19ddf stable. Two synthetic users, nine attempts, two topics.|
|pnpm pilot:dev --db ralevel_pilot_ind75 then pnpm pilot:preflight --db ralevel_pilot_ind75 --url http://localhost:3217|27 passed, 5 notes. Correct database, no shared cache, lesson and search available, set served without keys, later exam year excluded. 14 ideas, 51 questions, 22 numerical, seven glossary entries, no staff account, 9 points written, 0 reviewed, 0 ready.|
|Headless Chromium, fresh profiles, reduced motion, loopback and development Clerk allowed|Exercised real pages, keyboard, reload, set, notebook, test clock, feedback, report, export and cleanup. No requests matching PostHog, ingest, Google Analytics or vercel.live in the watched browser paths. Other external loads restricted. This cannot prove provider settings or all server traffic.|

No participant, teacher, production database, migration, deployment or paid generation. No signed-in A/B or staff browser session available. Real phone keyboard, assistive technology, cross-device sync, unrestricted third-party traffic, real seven-day return and production load remain unverified. The production image check was green on GitHub. I did not run an independent production build or a full pilot-off browser suite. No application changes made.

## Decisions by pull request

**Merge order after corrections** follows the rows. Keep the pilot off in production. Preserve ancestry or restack each child onto the actual merged parent and rerun checks on that diff. Don't delete a parent while a child depends on it. Recheck the exact release candidate with pilot off and then in a fresh rehearsal. A hold on a parent holds dependent merges. A conditional yes below covers the incremental change only.

|PR and reviewed head|Safe to land? |Required action or residual risk|
|---|---|---|
|[#62](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/62) b29d409 · isolation|Hold the guide as written|Correct the guest data inventory, withdrawal and reset procedure below. Isolation works for synthetic QA. Prove the analytics rewrite still works with the intended production build/runtime token arrangement.|
|[#63](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/63) 04d7dcf · marking|Hold standalone|Move the latest-code hide fix and regression test from #70 here or land the corrected stack together. Replace the unsafe r1 instructions. The rule can land behind the switch pending teacher approval.|
|[#65](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/65) 50d00a3 · controls|Hold|Use the same open-report inputs in both readiness views. Align the reviewed label and independent review claim. Add self-only and approved-with-report parity tests.|
|[#66](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/66) 18bd392 · content|Yes as drafts after dependencies|Correct the teacher inventory before handoff. Keep every revision unapproved pending named review. Check the shared example and rubric.|
|[#67](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/67) 4e287e7 · discovery|Yes behind the switch|Retain ordinary non-course links and validated return destinations. Smoke-test Home, Notes and resources with pilot off before release.|
|[#68](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/68) c4ebdd9 · continuity|Yes for guest scope|Do not open account beta. Verify the shared-device claim flow and offline boundary with two development identities first.|
|[#69](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/69) f110686 · metrics|Hold decision-making use and current reporting claims|Separate QA from enrolment, fix or narrow denominators and define cutoff semantics. Add the counterexamples below before relying on reports.|
|[#70](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/70) 5f44e4c · reads, refresh, budgets, reader|Conditional yes with paid work disabled|Keep the hide fix in the first multi-version change. Bound the cost claim, document broad invalidation, test an actual warm cache. Reject unbudgeted legacy work before opt-in. Split unrelated paid work if enabling it is planned.|
|[#71](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/71) 3fb4c7e · protocol|Hold as executable instructions|Amend data handling, attribution, scheduled-return claims and gates. Publish only an empty template and anonymised aggregates in version control. Owner and teacher sign before use.|

Standalone defect verified by comparing lib/course/content/types.ts at f110686 with #70. With no approval, shownRevision selected the **first** code revision while the learner got the newest. Hiding r1 could leave r2 visible. The cumulative fallback selects the last code revision. This repairs the immediate hide, with a separate consequence for the proposed r1-only withdrawal below.

## Recheck of every original finding

|ID|Verdict and evidence|Remaining acceptance test or consequence|
|---|---|---|
|A01|**Improved, policy open** T/B. All five bad marks reversed. All 22 central values accepted. Precision and unit caveats below.|Teacher to decide examples, rounding, input tolerance and feedback before invitation.|
|A02|**Open, blocks** T/S. Preflight explicitly reports 5/5 sections and 51/51 questions still drafts. Four sections r2, projectiles r1.|Named independent subject reviewer checks the exact served versions, written tasks and explanations. Confirm 9/9 with no pending changes or open blockers.|
|A03|**Partial, blocks data sign-off** B/T/S. Local analytics suppressed, but Clerk assets still external and a guest report survived clearing.|Disclose and control all stores. Exercise withdrawal, retention and removal before recruitment. Production identification unchanged in scope.|
|A04|**Pass for internal rehearsal** T/B. Repeatable fixture, stable digest, real deep link and exam-year isolation. No staff and no approvals in a clean seed.|Distinguish runnable from student-ready. Re-establish signed evidence after any reset.|
|A05|**Open for accounts** T/S. Synthetic isolation, account-scoped work and explicit import are useful. The next user can affirm an unowned guest history. No live auth observation.|Guest-only with a separate profile per person, no account switching. Require real identity matrix before sign-in.|
|A06|**Pass for pilot path** B. At 390 Home AS Level → Physics course → Start lesson opens 2.1. Legacy titles differentiated. Search preflight finds Motion graphs.|Test unaided discovery. The AS selector and other resources remain distractions.|
|A07|**Improved** B/S. Browser-only wording appears with saved work. Next sign-in may still import earlier answers.|Ask the learner to predict what happens on a different device and if another person signs in. Describe the optional transfer.|
|A08|**Partial** T/B/S. Recorded set, outcome, hint, fresh status and visit fields, export deduplicated. QA counted, observed due events condition the sample.|Require explicit inclusion, date window and observer reconciliation below.|
|A09|**Pass in draft** S/J. Sketch, algebra and experiment require a response before reveal. A paper instruction cannot tell whether the learner produced it independently.|Collect and have a teacher score unaided work before revealing steps.|
|A10|**Partial** T/S. Readiness checks version, pending work, independent approval and double use. Reviewed label and preflight have weaker meanings.|Test identical state against staff and preflight, including one unresolved report.|
|A11|**Pass at 320** B. Full Sections control, place on its own line, Escape restores focus. Quick and full preserve motion-graphs.|Check native magnification, keyboard and screen reader. Extreme squeeze still overflows.|
|A12|**Pass with visual debt** B. Four misses gave one named first step and three remaining, with all four due tomorrow.|First solution sits below two large boxes. Observe whether learners can find it.|
|A13|**Pass in logic** T/S. Exhaustion offers a labelled repeat and worked route, with no false fresh clearance.|Exercise a real exhausted reserve on a phone. Count this separately from fresh opportunities.|
|A14|**Substantial improvement** T/S. Cold revision payload now flat in the measured edit series. Student history work still grows.|Measure true document work and tail latency at greater scale. No index change for this trial.|
|A15|**Partial** T/S. Course and search use an hour and share invalidation tags. Legacy reader, independent fills and broad refresh remain.|Warm two subjects and old reader, change a topic in a disposable fixture, measure freshness and collateral misses across processes.|
|A16|**Pass** B. Single lesson invitation and useful chapter orientation replace duplicate actions.|Keep current treatment while only one lesson exists.|
|A17|**Partial, dormant** S/T. No paid start by default. Accounting depends on supplied rates, completed steps and presence of a budget.|Keep off. Require legacy and concurrent work tests and an external hard ceiling.|
|A18|**Pass in draft** S/J. Reversal states direction and asks about distance to origin. Revised free fall distinguishes ideal model from measurement.|Teacher checks ambiguous timing language and which slope is fitted.|
|A19|**Improved** B/T/S. Both resource types reachable, History papers visible, general flashcards have a return link. Address validation limits destinations.|I returned from cards to the lesson. Exact section after every round trip and every paper filter not established.|
|A20|**Pass in Chromium, phone open** B/T. At 320 entered abc, checked, replaced with 17.66, chose m/s and immediately reloaded. Both restored, then correctly marked wrong.|Repeat with native decimal keyboard, minus, paste, change unit, blur and reload before phone cohort.|

## Assessment and teaching evidence

I compared the current bank to the Phase 7 extraction. All 50 original serialized records were identical where retained. I used the [independent calculations](physics-phase-7-audit.md#independent-solution-ledger) for unchanged items, checked the new shuttle separately, selected the latest record per ID and called lib/course/practice/grade.ts with the recomputed values at 12 significant digits. This counts distinct questions once. The old versions still exist. All 22 numerical checks passed. The 29 choice keys agree with the physics below. No incorrect central answer found. This is a desk review, with a subset used in Chromium.

|Numbers, IDs omit p21-|Expected values in the requested SI units|
|---|---|
|cyclist, lift, skateboarder|400/80 = +5 m/s, −8/16 = −0.5 m/s, −8/4 = −2 m/s²|
|cable-car, drone, ball-slope|Signed areas 4+16+3 = 23 m, −8+2 = −6 m, 12+3 = 15 m|
|sledge, tangent-car, lorry, ramp-trolley|−6/4 = −1.5 m/s², 2×4 = 8 m/s, −8/4 = −2 m/s², −2−2×2 = −6 m/s|
|overtake, cyclist-brakes, bus-stop|800/400 = 2 m/s², 81/4 = 20.25 m, −25/5 = −5 m/s²|
|train-distance, van-slows|30×60/2 = 900 m, (225−25)/80 = 2.5 m/s² magnitude|
|stone-later, return-time, g-gradient|15−19.62 = −4.62 m/s, 9.81×1.5 = 14.715 m/s, 2×4.85 = 9.70 m/s²|
|bench, cliff, kicked-ball, football|2√(2.5/9.81) ≈ 1.00964 m, 4.5×9.81 = 44.145 m, 20 cos 30° ≈ 17.32051 m/s, 12/cos 37° ≈ 15.0256 m/s|

|Choice IDs and checked keys|Reasoning cross-check|
|---|---|
|swimmer B, fetch C, train-sign D, trolley-sign B, cart-readings A|Net displacement over time, round trip zero velocity, signed velocity and change, constant −1 m/s² through the reversal.|
|robot-route B, lift-acceleration D, scooter-parts B, tangent-cyclist C, robot B|Rest plateau, +3/0/−2, steepest interval 3–4, tangent 3, signed area +6.|
|shuttle C, furthest C, flat-line A, boat D, tangent-skater B, model-train C|Return at 8 s, turning point at 3, zero gradient vs zero height, slope 2, tangent 6, stopped 42 m ahead.|
|landing C, average-assumption B, does-not-apply D, bouncing-ball A|40 s, linear velocity, changing drag and nonuniform impact.|
|derive-final B, derive-no-time D, derive-triangle A|u = v−at, eliminate t for v²−u² = 2as, area ½at².|
|highest-point C, late-timer D, height-error A, g-axes B|Acceleration remains downward, short measured time inflates g, constant offset shifts intercept, h vs t².|
|two-marbles B, zero-at-top D|Same flight time under the model, threefold range, only the vertical velocity vanishes.|

**Boundary probes.** The old false positives 20.55, 17.66, 1.014, 14.76 and 5.05 all failed on current cyclist-brakes, kicked-ball, bench, return-time and cyclist respectively. For 20.25 the grader accepted 20, 20.2, 20.3 and 2.0e1, rejected 20.0 and requested more digits for 2e1. Both 14.71 and 14.72 passed the exact halfway rule. 1.010, 0.90 km, 900 m, 5e0 and 5 m s⁻¹ passed. Bare 5 ms was refused. [Observed feedback](independent75/mark.jpg) gives the method but a learner who got close could use the unrounded intermediate before “17”.

- **Small residual false positives.** precision.ts treats very close values as equal. 5.000000004 and 17.32050809 passed despite unjustified last digits. Low classroom impact, relevant to a claim of exact last-place correctness. Specify a supported precision and test adjacent values there.
- **SI case and attempts.** 5 M/S and 900 M passed. Ease of input is useful, but case matters scientifically. Prefer a notation reminder. For default precision sledge −2 and cable-car 2e1 were valid wrong attempts. Only an explicit figures minimum triggers the earlier refusal in grade.ts. Decide whether to warn before consuming a one-figure rounded attempt and state the default visibly.
- **Teacher pack errors.** The numerical table calls drone kept back even though shuttle replaced it. g-gradient gives the slope numerically, so it tests the factor of two, with no graphical reading uncertainty. Distinguish it from tangent estimation. Recommend exact stated data, either neighbour on exact ties, accept valid extra digits with a precision reminder, use the stated g and set any graph tolerance from the scale before seeing responses. Do not advertise this as an exam board rule.

**Lesson review by objective.** 2.1.1 distinguishes distance from displacement and negative acceleration from slowing. 2.1.2 now asks for a sketch. For x = 3t−0.75t², the maximum is 3 m at 2 s and the return is at 4 s. An instantaneous stop at capture is a model boundary. 2.1.3's new shuttle is genuine transfer. The first 2 s contribute 8 m, the next four net zero, then −4 m/s crosses the start at 8 s and ends at −4 m. The flat-line distractor alone cannot uniquely diagnose a height misconception. 2.1.4–5 need learners to explain the difference between a displacement tangent and a velocity slope. Prefer a separate gradient example over reusing an area example without evidence.

2.1.6–7 now give space for algebra before revealing an answer. Check that a derivation dividing by a treats a = 0 separately and that irrelevant roots are rejected on physical grounds. 2.1.8 is stronger with apparatus, distance, repeated heights and uncertainty. A late release after starting the timer gives too small a single-drop estimate, a late timer start gives too large a value. A fixed timing delay distorts the h vs t² relation. A fixed height offset leaves the fitted slope unchanged only with a free intercept. Score those distinctions and avoid giving away the measurement point in the drawing. 2.1.9 retains sound independent components under negligible drag. Require a learner to explain why horizontal velocity remains at the apex. None of the multiple-choice scores establishes independent written competence.

## Browser comparison and student journey

Compared original Phase 7 JPEGs against my [new captures](independent75). Eleven surfaces at 1440×960, 390×820 and 320×820 had zero document width overflow. These are viewport captures, with different fixture inventories. The original had 32 topics and this one has two. A sparse library says little about density at full scale.

|Before → after|Observed change and cost|
|---|---|
|[Home 390](phase7/home390.jpg) → [now](independent75/home390.jpg), [Notes 1440](phase7/notes1440.jpg) → [now](independent75/notes1440.jpg)|Home now reaches the course from AS Physics. The selection may still require scrolling. Notes looks much lighter in the reduced fixture.|
|[Course 1440](phase7/course1440.jpg) → [now](independent75/course1440.jpg), [390](phase7/course390.jpg) → [now](independent75/course390.jpg)|Strong cyan invitation starts 2.1. Older 1.1 is distinguishable in words. The correct first action is much clearer.|
|[Chapter 1440](phase7/chapter1440.jpg) → [now](independent75/chapter1440.jpg), [new 320](independent75/chapter320.jpg)|Purpose, one button and section links give enough orientation without repeating the pitch.|
|[Lesson 390](phase7/lesson390.jpg) → [now](independent75/lesson390.jpg), [quick 320](phase7/quick320.jpg) → [now](independent75/quick320.jpg)|Typography and hierarchy hold up. The location gets its own line, costing some vertical space. The motion-graphs fragment survived switching views.|
|[Results](phase7/results.jpg) → [now](independent75/results.jpg), [tomorrow](phase7/tomorrow.jpg) → [now](independent75/tomorrow.jpg)|Specific acceleration action replaces generic recovery. The same ideas recur in two tall panels before the answers.|
|[Cleared](phase7/cleared.jpg) → [now](independent75/cleared.jpg), [saved work](independent75/saved.jpg)|A clear end state. Guest continuity depends on keeping the same browser profile.|
|[Cards 390](phase7/cards390.jpg) → [now](independent75/cards390.jpg), [History papers](independent75/resources390.jpg)|General library remains separate. I followed Back to your notes from Physics cards. The fixture has no 2.1 deck.|

A 195 CSS pixel squeeze produced 104 px extra document width in the lesson, 97 in practice and 43 on Dashboard. This is an extreme stress proxy, not a native zoom measurement. Prioritise real phone input and zoom before extrapolating from screenshots.

**Interaction evidence.** For velocity +6 to −2 over 4 s I chose 10 m. Feedback separated 9−1 = 8 m displacement from 10 m travelled. Keyboard endpoint zero gave 12/12, [steady](independent75/Steady.jpg) 16/16 and [backwards](independent75/Alwaysbackwards.jpg) −16/16. Reset and save worked. In a separate five-question run I used one hint, preserved a selected answer across reload, scored 1/5 and found four due. In another profile I missed swimmer, saw a similar cyclist question, advanced the rehearsal clock, and cleared the idea on [lift](independent75/delayed.jpg) with −0.50 m/s unhinted. The [offline check](independent75/offline.jpg) preserved my trolley choice and [retry](independent75/reconnected.jpg) produced correct feedback after reconnection. A first script tried to answer before the number field was ready. Waiting for the answer control and retrying in a fresh set resolved it. The clock proves the transition logic only.

## Where the safeguards and evidence fall short

### Guest data, staff review and publication

1. **Verified persistence outside the browser.** In a clean guest profile, open Describing motion → Report an issue → Typo, enter a unique synthetic note and send. I received HTTP 201 and a [receipt with Withdraw report](independent75/reported.jpg). I chose Remove this browser’s study data and confirmed. The check showed [no earlier work](independent75/removed.jpg). A read-only count by the exact synthetic note in the local lessonreports collection returned **1**. app/api/learn/reports/route.ts stores the note and has a separate DELETE by public ID. Clearing study work is a different operation. The guide's “Guest sessions leave nothing there” is false. The test did not establish whether a receipt is recoverable later. Document withdrawal before clearing, verify deletion on both sides, map notes and receipts to the removal process without collecting names, or disable reports for the trial. Browser analytics suppression does not prevent this write.
2. **Reset is too broad for individual removal.** lib/physics9702/rehearsal/seed.ts drops the disposable database on reset. That can erase approvals, staff evidence, reports and other participants’ observations. Restarting the memory service loses state too. Separate disposable QA from a controlled trial, preserve an approved version manifest and authorised minimal review evidence, and reconcile them before each session. Do not use a whole-database reset as a per-person procedure.
3. **Different readiness calculations.** lib/physics9702/rehearsal/preflight.ts:89 omits reports. lib/course/pilot-study-server.ts:36–40 supplies countOpenReports to pointCoverage. The database-only rerun after my note still passed 18 checks with five notes and no report warning. On fully approved content this could yield a false ready point. That latter state is inferred from code. In lib/course/content/coverage.ts:251–275 required parts can count as reviewed while selfOnly still blocks pilotReady. Both qualifications and independent approval are stronger than generic approval. An approval by an authorised head or admin cannot certify teaching expertise. Rehearse approval, new pending edit, stale submission, hide, restore, independent re-review and open/resolve report on the same exact version in both views. Require the same reason for every block.
4. **No selective r1 button in the inspected flow.** lib/course/content/workflow.ts:201 takes shownRevision, types.ts takes the maximum hidden revision and build.ts withdraws through that number. On a fresh r2 item, Hide retires r2 too. Show removes the last hide, potentially restoring both. Use fresh profiles and verify no r1 assignment or old staff override. If actual legacy sets exist, test a selective retirement process separately. Do not tell a reviewer to hide all 22 current items.
5. **Account boundary.** A counts-only offer and explicit choice reduce accidental transfer but anyone signing in next can accept the guest work. Prove guest → A decline and accept in separate runs, sign out → B, offline account switch with queued writes, reconnect and duplicate retry, second device, sign out and browser back. Check IDs, saved sets, hints, reading position, notebook and dashboard, including before network responses. Stop on any cross-user exposure. Synthetic tests cannot settle Clerk transitions.

### Measurement and privacy

- **Real export, artificial person.** I supplied the same downloaded file twice to pnpm pilot:report. Six events read became three, one guest, one visit, one wrong inline answer and three active seconds. Deduplication worked. The file came entirely from automation. lib/course/track.ts assigns cohort for a browser with a code and no clock offset. The rehearsal check creates such a code. Require an enrolment list matched to consented sheets, separate QA files and reject test profiles. The protocol's manual cross-check helps. “Real sessions only” is stronger than the filter. No name, email or raw answer appeared in my file. The lesson_opened metadata ID exceeded 40 characters despite the guide's field limit. brief applies to props.
- **Missing non-returners.** lib/course/practice/notebook-events.ts and components/practice/useNotebook.ts emit due status when observed. lib/course/metrics.ts:142–156 needs an observed available due event. A learner who misses on day zero and never opens a due notebook can disappear from the denominator. Reconstruct eligibility from scheduled misses and reserve availability, or label the measure “among observed ready ideas”. Count never returned, returned without attempting, hinted, repeated, withdrawn and unavailable separately. Keep scripted misses out of natural accuracy.
- **Date test.** I fed report() two meaningful checks from one profile on Dec 22 and Dec 29 with distinct IDs and visits, observedThrough Dec 23. It reported two visits, one return and one censored seven-day record. The option governs maturity only. Filter before calculating or document that callers must exclude later events. Also test an unchanged suggestion shown again after session timeout in a still-open tab. track.ts checks the shared sent set before adding the visit ID.
- A scheduled day 1–2 session measures assisted access to a later opportunity. A supervised local browser may be unavailable between visits. Record actual opportunity through day 7, missing exports and planned versus spontaneous visits. Do not infer voluntary retention from this design. The observer decides unaided completion. Store sheets, exports and participant codes outside Git. Publish aggregate counts with denominators and exclusions.

### Performance, caching and wider regressions

- **Measured locally.** At 80 unapproved edits per item the older course read returned 4,562 revisions / 10,779 kB. New cold read returned 82 / 194 kB, warm zero bodies, one after a single change. Recurring metadata fell from 249 to 14 kB. One sample went from 160 to 15 ms cold and 5 ms warm. lib/course/content/live.ts still filters embedded revision arrays in MongoDB and matches requested pairs. Approved history, hidden records and course size can grow. Payload is bounded in this experiment. Total database work is not proven constant.
- **Complexity risk.** The shared 2,000-entry body map clears wholesale. A load computing only missing bodies can await readBodies while another clears entries it assumed present. Subsequent non-null assertions deserve a forced interleaving test near capacity. This is a code risk, not a reproduced outage. Prefer a request-local snapshot if demonstrated.
- **Long histories.** At 5,000 saved answers, 394 on the idea, a save examined 790 answers in five read calls, notebook 10,397 and seen list 5,001. At 50 answers the save and notebook examined 10 and 107. Consider a targeted history query and summary before changing indexes. An index alone cannot avoid reading a whole notebook.
- **Freshness.** lib/course/cache.ts shares a 3,600 s lifetime but separate fills can expire at different times. Refresh includes the global curriculum tag alongside the course key. Other subjects can be evicted. lib/data/curriculum.ts still has a day-long legacy path. Cache mocks and tag equality do not prove simultaneous visibility. Check warm search, chapter, lesson, old URL and second subject across two processes after approval, hide and external edit. The old standalone invalidation script is not a reliable live-server refresh.
- **Outside Physics.** lib/physics9702/pilot.ts restricts the entry to local, non-Vercel development for Cambridge AS 9702 exam year 2027. Tests and the 2028–30 rejection support that boundary. History papers, ordinary cards and non-course links are useful smoke coverage. Shared Home, dashboard, library return links, analytics and cache code still run outside this lesson. lib/course/return.ts restricts local learn paths, known view/year parameters and fragments. next.config.mjs conditions ingest rewrites on the build configuration and duplicates policy logic. Check production-equivalent builds with and without the intended token, no live analytics destination, signed-out and test-account dashboard, a non-course subject and an older reader. I found no confirmed production break in the exercised paths.
- **Cost protection.** lib/course/content/drafts.ts:226–278,387 and budget.ts reject disabled paid operation. With rates configured, isSpent(undefined) is false and charging is conditional on job.budget. An old job without a budget could proceed unmetered if present. Task leases do not reserve money for parallel work or invisible retries. Require a legacy-job rejection, concurrent near-limit test, billing reconciliation and provider ceiling before enabling. No actual provider calls.

## All 20 tracker decisions

The last column concerns a **supervised guest trial on the host computer**. Phone, account and production decisions are separate. “Engineering” means evidence supports a technical default independently, subject to the owner's authority over changes. No policy decision or teacher approval is recorded by this audit.

|# and plain meaning|Who and recommended choice|Consequence|Blocks first guest trial?|
|---|---|---|---|
|1. Production sends names and email to analytics|Owner. Plan a separate move to an opaque stable ID and omit name/email after checking reporting dependencies.|Historical joins may change. Local analytics stay off.|No while isolated. Resolve before enabling participant reporting.|
|2. No analytics consent control|Owner. Keep external analytics off and obtain explicit permission for the local study and optional export.|No live funnel. Declining export must be workable.|Yes to agreeing the policy. A new banner is unnecessary for an analytics-off rehearsal.|
|3. Replay and automatic capture settings unknown|Owner with provider access. Inspect and record settings, disable unnecessary capture.|Verifies what the source tree cannot show.|No with reporting verifiably off. Yes before any live collection.|
|4. How a phone connects|Owner and engineering. Use an approved supervised device and isolated network, never expose the development server generally.|Desktop sessions cannot establish phone usability.|Phone wave only. Record any change to the planned sample.|
|5. Permission, removal and retention|Owner. Approve participant and guardian process, name the operator, cap profiles at final visit or 14 days, set specific deletion dates for sheets, files and reports. No recording by default.|Requires a selective removal drill including free text, separate contact list and safe storage.|**Yes before recruitment.**|
|6. Clerk receives an initial request|Owner. Disclose the development provider and initial URL. Use neutral URLs and guest-only profiles. If unacceptable, isolate authentication first.|A guest still has external network contact.|**Yes** until accepted and disclosed or removed.|
|7. What qualifies as a correct number|Qualified teacher. Sign the seven policy questions against the boundary cases above, including g, graph readings and near misses.|Sets a defensible marking rule. Retest if changed.|**Yes.**|
|8. Old saved questions retain r1|Engineering can check exposure. Teacher and owner choose policy. Use fresh sets, verify r2 and exclude stale profiles. Avoid blanket Hide.|No r1-only control found. Hiding r2 would remove valid questions too.|Exposure blocks. No separate purge required if no r1 is reachable by participants.|
|9. Who can approve|Owner names an independent qualified Physics teacher. Restrict the approval procedure to them and record revision IDs.|Admin permission alone cannot establish expertise.|**Yes.**|
|10. Two objectives share one example|Teacher. Prefer a distinct 2.1.5 gradient example, or justify dual use in a version-specific independent note.|Protects separate evidence for area and slope.|**Yes** until accepted or replaced.|
|11. Which lesson to sign|Teacher. Review four r2 sections and r1 projectiles, plus all live questions. Recheck any restored version.|Avoids signing an obsolete lesson.|**Yes.**|
|12. Who owns work after sign-in|Owner. Keep guests on dedicated profiles. Retain explicit opt-in only after testing both choices with shared-device safeguards.|Another account can claim earlier guest work.|Accounts only if sign-in is prevented during guest sessions.|
|13. Two development accounts|Owner signs in, engineering observes the identity matrix above. Use no student identities.|Proves real session and offline boundaries.|Account trial only. Staff verification still needs an authorised reviewer.|
|14. Send richer events in production|Owner. Keep the existing field allow-list and do not add visit or mistake detail.|Study uses local evidence only.|No.|
|15. Download event records|Owner and participant. Explain fields, obtain specific permission, match profiles to sheets, encrypt stored files, limit access and delete on schedule.|Fewer complete exports. Report missing cases and preserve an observer-only option.|**Yes** to data rules. Export itself is optional.|
|16. Count active reading time|Engineering. Keep 30 seconds idle and 15-second sampling for now. Compare with an observer stopwatch.|Quiet reading may be undercounted. Use as supporting evidence only.|No.|
|17. Older lesson addresses can remain stale|Engineering recommends accepting the day for unrelated legacy pages, marking the ineffective script clearly and scheduling a separate staff refresh decision.|Old URLs may lag. Check trial links before each visit.|No if routes are verified.|
|18. Enable paid drafting|Owner. Leave off. Require real rates, provider ceiling, concurrency and old-job safeguards first.|Manual content review continues without unexpected spend.|No.|
|19. Add a saved-answer index|Engineering. Defer. Compare query plans and latency at realistic scale before proposing any database change to owner.|Small pilot tolerates present reads. Large histories cost more.|No.|
|20. Approve protocol, scoring and threshold|Owner and teacher. Guests only, two independent staff dry runs, teacher signs both rubrics. Freeze 4/5 then 6/7 unaided per combined task and zero unresolved critical issues.|Small-sample usability gates only. Keep failed waves and distinguish scheduled return from retention.|**Yes** for wave one procedure and rubrics. Finalise wave two rule before that wave.|

## Updated scores and release sequence

|Area|Phase 7|Now /10|Reason|
|---|---:|---:|---|
|Discovery and course selection|5|8|The featured path reaches the interactive lesson.|
|Reader and visual design|8|8|Strong hierarchy and graphs. Results still compete for attention.|
|Mobile usability and accessibility|7|7|Toolbar and persistence improved. Device and assistive evidence still missing.|
|Teaching and syllabus fit|7|8|Stronger production tasks, one shared example and no independent sign-off.|
|Assessment|5|7|Five grading errors removed, policy and notation issues remain.|
|Return experience|7|8|Specific action and genuine delayed transfer, finite reserve and identity uncertainty.|
|Engineering and QA|7|8|Repeatable environment, integration suite and lower payload. Cache and cost risks remain.|
|Editorial controls|6|7|Stronger version checks with inconsistent readiness signals.|
|Measurement|4|6|Traceable local records, weak enrolment and incomplete denominators.|
|Overall|6|7|A credible single-topic rehearsal.|
|Beta readiness|3|4|Technical progress cannot substitute for the missing human checks.|

Judgment scores are not averages or probabilities. A single critical teaching, privacy, marking or journey failure still stops a wave.

1. **Engineering first.** Correct the stack and instructions above. Re-run the original five probes, r1/r2 withdrawal, report lifecycle, readiness parity and export counterexamples. Recheck production-equivalent pilot-off routes and the rebuilt stack.
2. **Owner and teacher next.** Appoint one reviewer, settle consent and retention, review the exact manifest, approve marking and written scoring, reconcile 9/9 and confirm no open blocking reports. Preserve evidence across resets. Do not rely on preflight exit code alone.
3. **Dry-run twice before inviting anyone.** Two colleagues who did not build it should run the script unaided in separate clean profiles. Include deletion and a return opportunity. Require physical keyboard checks for phone participants and actual account testing for sign-in. If only desktop guests proceed, record that limit explicitly.
4. **Only after those gates**, use the proposed five-person moderated wave, fix and retest the three biggest problems, then the seven-person wave. Report counts and opportunities, keep raw participant data out of this repository and make no claim of broader student readiness from this audit.
