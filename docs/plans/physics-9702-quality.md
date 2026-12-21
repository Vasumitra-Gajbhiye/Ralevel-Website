# Physics 9702 • Content, data and verification

Companion to the [phase plan](physics-9702.md) and [page specifications](physics-9702-pages.md). Treat the following as implementation contracts. Adapt names to the code that exists when the phase starts. Document material deviations in the PR.

## Academic scope and evidence

Use [Cambridge’s 9702 subject page](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-international-as-and-a-level-physics-9702/) as the source index. Check for newer versions and correction notices before each batch. Use the year of examination. An AS student and a student completing A Level in different years may need different editions.

| Exam years | Evidence to check |
|---|---|
| 2025–27 pilot | [Syllabus](https://www.cambridgeinternational.org/Images/664565-2025-2027-syllabus.pdf) and [update](https://www.cambridgeinternational.org/Images/766563-2025-2027-syllabus-update.pdf). See printed pages 10–12 for assessment, 17 for Kinematics and 40 onwards for paper details and practical skills. |
| 2028–30 | [Syllabus](https://www.cambridgeinternational.org/Images/744626-2028-2030-syllabus.pdf) and [update](https://www.cambridgeinternational.org/Images/766564-2028-2030-syllabus-update.pdf). Compare objective text, numbering and assessment separately. |
| Authentic papers | [Cambridge's public Physics paper collection](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-international-as-and-a-level-physics-9702/past-papers/). Verify syllabus, component, session, variant and mark scheme before associating a paper. |

For the pilot, AS includes theory topics 1–11 and practical preparation. Full A Level includes the AS foundations and additional material. Support the distinct work of Papers 1–3 at AS and Papers 4–5 for the additional assessments. Label the stages in student language. Keep the legacy A2 value as an internal mapping where needed.

### First content brief • 2.1 Equations of motion

This is the proposed teaching sequence, paraphrased and grouped for the product. The numbers refer to the nine outcomes within 2.1. Retain the exact identifiers from the approved outline after verifying the mapping.

| Outcome | Student task | Evidence to build and check |
|---|---|---|
| 1 | Describe a journey that reverses direction | Compare distance with displacement, then speed with velocity. Require a direction or clear sign convention. |
| 2 | Translate a description of motion into graphs | A matching task with labelled axes, scales and units. Include a stationary interval. |
| 3 | Find net displacement even when velocity changes sign | The interactive signed-area example in the page guide plus a fresh variant. |
| 4 | Read velocity from a displacement graph | Contrast a secant over an interval with a tangent at one point. |
| 5 | Derive acceleration from a velocity graph | Compare positive, zero and negative slopes. Use one distractor based on area. |
| 6 | Reconstruct an equation for uniform acceleration | Show assumptions and a derivation. Explain when the equation does not apply. |
| 7 | Choose and apply an equation, including a falling body | A worked example with sign convention, unit conversion and a plausibility check. |
| 8 | Evaluate a way of measuring free-fall acceleration | A diagram, sample observations and a question about measurement limitations. |
| 9 | Reason about horizontal and vertical motion together | A labelled trajectory with a shared time scale and independent component reasoning. |

**Minimum per outcome for the pilot** — At least one verified explanation, quick-revision point, worked or visual example, embedded check, two independent practice items and one reserved follow-up variant. One asset can support multiple objectives when the reviewer confirms the link. Give every question a primary objective for reporting. Count genuinely different problems separately from numeric reskins. Use existing cards where they match. Missing deck coverage is visible to staff and does not block a useful lesson.

## Data contracts

### Identity and versions

- Use a course key such as `cambridge/physics/9702/2025-2027`. Model AS and additional content as stages. Full A Level combines them. Scope each point to edition, stage and verified point ID. Keep a stable section ID independent of titles, display order and URLs. Sort decimal-looking IDs by integer segments.
- Keep default-edition URLs working. Provide an explicit, shareable edition selector, such as `?syllabus=2025-2027`, when needed. Preserve the query through search, quick/full transitions, return links and bookmarks. Include edition in cache keys. Session preferences cannot silently reinterpret a saved explicit URL.
- Reuse the approved flashcard outline as input. Its current unique index excludes years. Reference an immutable approved snapshot with outline ID, revision, years and source. Avoid overwriting an old edition or changing that index without a separate approved migration plan. Never assume a point identifier has unchanged meaning between editions.
- Map legacy Topic, MCQ, subjectGuide, glossary and flashcard IDs through an explicit reviewed association. Keep ambiguities unlinked. For flashcards use the existing exact live-version mapping. A staff edit that invalidates a card tag must also invalidate the topic link. Avoid copying cards or schedules into the course.
- Preserve legacy records. Introduce new models only where current fields cannot express the contract. Provide an additive rollout and rollback plan. Do not run migrations, backfills or production queries during implementation.

### Minimum records

| Record | Essential fields and guarantees |
|---|---|
| Edition | Course key, stage, reviewed source version and update notice, ordered chapter/topic/point IDs, status, approval reference. |
| Lesson revision | Stable lesson ID, edition, topic, revision, ordered sections, objective IDs, full and quick content, glossary links, reviewed graph parameters, worked examples, publication and provenance. |
| Question revision | Stable ID and revision, primary and secondary point IDs, format, prompt, assets, difficulty, marks, response rules, hints, distractor explanations, worked solution, misconception tags, source and review state. |
| Study session | Student or guest scope, session ID, edition, mode, frozen question versions and choice order, current index, skipped/flagged items, timestamps and status. |
| Attempt | Unique submission ID, session, question revision, primary point, response, units, hint use, outcome, marks, server time, classification as first attempt, retry or delayed check. |
| Reading state | Account, edition, lesson, most recent valid section, explicit read status, saved sections and last activity. Private by default. |
| Follow-up | Account, point, original attempt, unresolved misconception, due local date and resolution evidence. Merge repeated misses for the same skill into one visible task. |
| Review event | Item, exact revision, actor, action, reasons, source references, timestamp and prior approval. Preserve history after rollback. |

**Read and write boundaries**

- Serve public pages from approved, published snapshots only. Return a minimal display projection. Keep drafts, reviewer notes, generator context and answer keys out of initial question payloads and static page data. The server evaluates submitted answers using the pinned version. Reveal feedback at the appropriate stage.
- Resolve account identity from the existing server session and UserData ID. Never trust a client-supplied student ID. Keep personalised summaries outside shared caches. Enforce roles server-side on review routes. Validate and limit writes. Reuse existing authentication, maths rendering, rate limiting and analytics helpers.
- Pin question versions during a session. Edits affect future sessions. If a serious error forces withdrawal, skip the item, explain why and exclude it from the denominator. Never turn yesterday’s correct answer into a new mistake.
- Deduplicate submissions with a unique key and return the existing outcome on retry. Update attempts, follow-up state and daily counts safely under repeated delivery, network interruption and two tabs. Reconcile partial writes. A retried request must not increment counters twice.
- Invalidate the affected course tree, search index, availability counts, lesson and associations on publish, withdrawal or rollback. Avoid fetching every lesson body or every historic attempt to draw a course list. Verify query counts with a realistic fixture.
- Guest work stays on the device. Explain the persistence boundary. Offer explicit import into an account only if deduplication and account isolation are implemented. Preserve the existing device bookmarks. Do not attach one guest’s answers to a different account automatically.

## First scoring and review rules

1. **Reading** — Opening saves position. “Mark as read” changes reading state. Neither grants assessed progress.
2. **Recall** — Preserve the existing card scheduler, learned calculation and approved-outline denominator. Label it flashcard coverage. Keep the daily goal expressed in cards.
3. **Problem solving** — Count the first submitted answer per distinct question in a session. Record hint use separately. Report correct, attempted and skipped with clear denominators. Do not include unsent, withdrawn or repeated items in first-attempt accuracy. Show “Not enough evidence” instead of rating a skill from one attempt.
4. **Numeric answers** — Store the expected quantity, allowed units, conversion rules, tolerance and any precision requirement per revision. Reject invalid input without consuming an attempt. Test equivalent units, zero, negative values, rounding boundaries and scientific notation. Never evaluate arbitrary student expressions.
5. **Written answers** — Use original marking points and guided self-assessment. Label self-awarded marks separately. Do not infer a grade or auto-resolve a weakness from a self-report.
6. **A mistake** — Offer immediate feedback and a similar problem. Schedule another check for the following local day. A correct immediate repeat remains a retry. Resolve the task after an unhinted correct answer on a different, independently verified question on a later day. Another miss leaves it open. Where no fresh question exists, offer a worked example and flag the content gap. Never penalise the student for missing content.
7. **Activity** — Extend the existing generic study activity model and local-day helpers before adding any separate counters. A first submitted practice answer can count as a study day. Page views and toggling read status cannot. Preserve the current card goal and guest weekly log. Test that practice-only activity does not masquerade as reviewed cards.

## AI and human production workflow

**Default state is unpublished.** Existing legacy schemas can default to published. Use an isolated working revision and explicitly set safe defaults. Never allow a generator to update the live body directly.

1. A subject lead approves the specific syllabus edition, permitted source material, mapping and assignment. Define the expected student task, common error and assessment evidence for each point.
2. Generate one structured draft at a time. Include only relevant approved context, source pages and the expected block schema. Generate original explanations, examples and distractors. Keep official-paper links distinct from authored practice. Never copy another revision site’s prose, diagrams or questions.
3. Validate required fields, references, stable IDs, units, equation rendering, graph data, links and accessible descriptions. Check for duplicates and unsupported markup. Use trusted local components for graphs. Never render arbitrary generated code.
4. A separate verifier first solves each question without seeing the proposed answer. Compare the independent result, dimensions, tolerance, allowed methods and marking points. Check that an MCQ has exactly one defensible choice. Check quick notes against full notes. Escalate disagreements rather than voting them away.
5. A Physics reviewer sees the source, diff, mobile preview, checker output and complete solution. They approve a specific revision or request a correction. A new edit invalidates pending approval. Only authorised humans can publish. Keep the last approved version live during revisions.
6. Generate in small batches with task IDs, duplicate prevention, maximum cost and unit count, timeouts and a pause switch. Start with one lesson and its checks. After two unsuccessful corrections, hold the item for a person. Track cost and reviewer time per accepted asset. Limit the next batch to what the team can review.
7. Provide staff with a way to withdraw a flawed question immediately, resolve reports, correct affected scores and republish. Test restore and cache invalidation before mentioning a chapter as verified.

**Physics reviewer checklist** — Confirm scope and source, signs and vector directions, unit consistency, numerical precision, diagram scale and axes, formula assumptions, alternative valid methods, plausible distractors and mark allocation. Check that examples teach the target concept and that the delayed question requires transfer. Put uncertain claims on hold. Never advertise AI review as approval by a teacher.

## Evidence for release

### Automated and manual checks for each relevant phase

- Run `pnpm lint`, `pnpm typecheck` and `pnpm test`. Include the optional database suites when data changes. Only use the isolated test database. Check the current scripts and environment before running.
- Current local integration command, from repository root, when the disposable test service is already available.

```sh
MONGODB_URI=mongodb://127.0.0.1:27028/ralevel_test RUN_DB_TESTS=1 pnpm test
```

- Unit tests cover mapping, ordering, edition changes, URL construction, graph maths, scoring, recommendation order and time-zone boundaries. Integration tests cover unapproved content, privacy, duplicate submissions, publication rollback, withdrawn items and activity counts. Maintain seeded end-to-end tests for the three student journeys.
- Verify 320, 390, 768 and 1440px, keyboard-only, screen-reader labels, 200% zoom, reduced motion and a slow connection. No horizontal page scrolling. Preserve focus after a reveal. Confirm the graph works through table values. Keep the server-rendered notes readable if interactive features fail.
- Regression checks include homepage search, legacy links, History and Physics paper anchors, profile settings, existing deck scheduling, dashboard goals and both signed-in and signed-out navigation. Retry failed requests and test a missing deck. Capture a mobile and desktop screenshot plus evidence of a completed session.
- Before rollout compare reading-page load time and client bundle cost with Phase 0. Lazy-load interactive graphs and question controls. Investigate slow reads and avoid extra page-wide dependencies. Document manual checks honestly.

### Measure useful engagement

Use the existing analytics integration with its current consent and environment rules. Record only necessary identifiers, edition, route type, source, action, coarse outcome and anonymous session grouping. No answer text, private annotations, names or student emails. Do not load production data into development.

| Decision | Measurement |
|---|---|
| Can students get started? | Unique readers who submit a first check divided by unique lesson readers in the same cohort. |
| Is feedback helping? | Delayed, unhinted first-try accuracy on fresh variants after a miss. Also show how many eligible learners returned to try one. |
| Do students return? | Share of new active learners with another meaningful study action on days 1–7 after their first session. Separate guests where measurable. |
| Is time productive? | Active study minutes per learner per week alongside checks completed. Pause on hidden tabs and after inactivity. Do not reward longer page loads. |
| Can the team keep up? | Reviewer minutes per accepted outcome, held drafts, correction reports, unanswered reports and unverified points. |

Implement named events for opening a lesson, switching view, submitting a check, reviewing feedback, starting and completing a set, returning for a delayed check and following a dashboard recommendation. Deduplicate retries. Define local test events separately from production reporting. Capture the baseline before comparing changes.

### Pilot decision

Recruit five to eight volunteer Physics learners through the team using its normal consent process. No outreach is part of a coding task. Ask students to work unaided on a phone, then return on a later day.

1. Find the correct graph lesson from Home. Explain the difference between area and gradient.
2. Recover from a wrong answer and attempt a fresh variant. Explain what changed.
3. Save a section, leave and find it again. On the next visit, locate the delayed check and complete it.

**Proposed acceptance threshold** — At least four of the first five learners can finish each task without guidance. Require zero known critical Physics errors, incorrect marking defects, privacy issues or blocked journeys. Record raw outcomes, difficult steps and at least one thing students would remove. Small samples guide iteration. Do not treat them as proof of retention lift. Fix and retest before expanding. At AS scale compare equivalent cohorts across exam periods and use actual return and learning evidence to decide what to build next.
