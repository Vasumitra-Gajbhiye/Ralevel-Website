# Physics 9702 • Implementation plan for Claude

**Owner goal** — Make r/alevel the place a student can understand one difficult idea, practise it, learn from a mistake and return tomorrow knowing what to do. Perfect Cambridge Physics first. Keep the cyan-blue identity, the simple desk illustration and a calm, modern interface.

## Start a new Claude session

> Read AGENTS.md, CLAUDE.md, docs/plans/physics-9702.md and both companion files linked below. Implement only the first unfinished phase whose dependencies are present on your base branch. Check the actual code and open PRs before trusting the table. Tell me the student outcome and files you expect to touch, then build, test, commit and open a draft PR. Report review URLs, what to try, what passed, what remains untested and the next phase. Stop before merging, deploying, running migrations or accessing production data. Keep the rest of the site working.

- [Page specifications and student journeys](physics-9702-pages.md) define the interface and interactions.
- [Content, data and verification](physics-9702-quality.md) defines the academic review rules, persistence and release tests.
- If this plan is still in a draft PR, read the three files from its branch. Start implementation on a fresh branch from the latest approved application base. Keep the documentation PR separate. Use small commits with the repository email and run hooks. Stop and report a failing hook.
- Keep one reviewable outcome per PR. Split a large phase into labelled PRs. Avoid unrelated refactors. Update the table in the plan when it is tracked on your base, otherwise put the status and deviations in the PR. An open PR is not a completed dependency.
- Build with local fixtures and existing services. Do not generate the full syllabus, spend AI credits at scale, publish, email students, or make live data changes as part of a development phase.

## The first thing to get right

A student searches **“9702 velocity time graph”**. They reach the relevant section in **2.1 Equations of motion**, predict what a graph represents, check their reasoning, and discover they confused the gradient with the area. They see why, try a different graph and leave with a specific review saved. On another day, Dashboard opens a fresh question on the same skill. They can do this on a phone without navigating back to the subject picker.

Start with this one skill. Then finish all of Kinematics, then AS, then the additional A Level content. A good graph interaction and feedback on one misconception will teach us more than generating hundreds of pages up front.

## Scope and decisions

| Decision | Direction |
|---|---|
| First cohort | Cambridge International AS Physics 9702, exam year 2027. Keep 2028–30 separate and selectable only when verified. |
| Navigation | Home · Revision notes · Past papers · Flashcards · Dashboard · More. Put Resources, Practice and the existing secondary destinations in More. Keep Practice there until the owner decides to promote it. |
| Learn | Retire the duplicate landing page. Preserve existing course and topic URLs under /learn. Revision notes is the public label for this experience. |
| Notes | One canonical lesson per course, edition and topic. Full and quick views share reviewed material and links. |
| Practice | One question engine for lesson checks, targeted practice, mixed sets and later timed sets. Start from a topic or choose a focus directly. |
| Resources | Preserve the community library, textbooks, videos and external notes. Clearly distinguish them from reviewed r/alevel lessons. |
| Flashcards | Preserve Duet, staff review, existing deck identity, progress, streaks, scheduling and imports. Link by verified syllabus point. |
| Student progress | Distinguish reading, recall and problem solving. No single “mastery” score or predicted grade. |
| Outside this release | Other subjects, scholarship automation, public leaderboards, open-ended AI tutoring, automated grading of long answers and changes to the human-written blog workflow. |

## Starting position

Inspected against main at `812181a`. Recheck before coding. Local development data showed 32 published Physics topic records, 85 Physics MCQ records marked published and an approved CAIE AS 9702 outline for 2025–27. These are inventory counts only. Check syllabus fit, review history and topic distribution.

| Area under apps/website/src | Reuse and correct |
|---|---|
| `models/Topic.ts`, `lib/data/curriculum.ts`, `lib/curriculum-routes.ts` | Existing board, level, course, chapter and topic paths. Topic already holds intro, detailed notes and quick revision Markdown. The topic reader currently loads only part of it. |
| `app/(others)/learn`, `models/subjectGuide.tsx` | Chapter pages also use a separate guide. Resolve the order and identity from one map. Keep useful reviewed chapter introductions. Audit every child route for sample data. |
| `lib/data/study.ts`, `lib/study-catalogue.ts`, `components/study` | Subject and topic search, saved items and tab-local recent pages. Extend these instead of creating another catalogue. |
| `models/MCQ.ts`, `lib/data/mcq.ts`, `components/quiz/McqQuiz.tsx`, `components/study/Practice.tsx` | Current practice has several paths. The chapter loader filters calculations, substitutes demo Waves questions on empty/error and uses position as ID. The standalone practice tool has static subject sets. Neither should silently power the pilot. |
| `models/flashcardOutline.ts`, `lib/flashcards/coverage.ts`, `lib/flashcards/agent` | Approved objectives, exact card version matching and generation/review patterns. Existing outline uniqueness omits exam years. Snapshot approved versions before mapping content. |
| `app/(others)/dashboard`, `lib/study-dashboard.ts`, `lib/study`, `models/studyActivity.ts` | Extend the existing recommendations, account activity and time-zone rules. Preserve daily card goals independently of any device-local weekly goal. |

## Delivery order

Each row depends on the previous row unless stated otherwise. Every phase starts **planned**. Finish the exit test before marking the row complete.

| Phase | Reviewable outcome | Status / PR |
|---|---|---|
| 0 | Evidence, route inventory and repeatable pilot fixtures | [Verified locally](physics-9702-baseline/README.md) · draft review |
| 1 | One verified course map, edition and URL contract | [Merged in #53, awaiting Physics review](physics-9702-course-map.md) |
| 2 | One path from homepage to course, chapter and topic | [Merged in #54](physics-9702-navigation.md) |
| 3 | An excellent 2.1 reader with a working graph and quick view | [Merged in #55, awaiting Physics review](physics-9702-reader.md) |
| 4 | An inline check, targeted practice and useful feedback | [Merged in #56, awaiting Physics review](physics-9702-practice.md) |
| 5 | Saved progress, mistakes and the next visit | [Merged in #57, awaiting Physics and product review](physics-9702-progress.md) |
| 6 | Staff review, corrections and controlled AI drafting | [Merged in #58, awaiting Physics and product review](physics-9702-review.md) |
| 7 | All of Kinematics verified and tested by students | [Built, awaiting a Physics reviewer and real students](physics-9702-kinematics.md) · draft @@PR@@ |
| 8 | Complete AS coverage, structured questions and paper skills | Planned |
| 9 | Additional A Level content, exam tools and rollout decision | Planned |

### Phase 0 • Know what exists

1. Run the site locally. Record current desktop and mobile screenshots, routes and broken transitions for the example journey. Trace Home, Notes, Learn, Resources, search, old quizzes, decks and Dashboard.
2. Add a read-only, local-only audit command. Report counts by board, level, code, edition, chapter, topic and approval evidence. List orphaned, duplicate, out-of-order, empty, demo and uncertain records. Count MCQs per objective. Never dump private fields or working copies.
3. Create deterministic test fixtures for one approved objective set, one missing mapping, changed syllabus text, a live deck, missing deck, student with history and new guest. Keep sample content out of public routes. Capture baseline events where available. Record missing measurements as unknown.
4. Define one pilot switch scoped to Physics 9702 with a safe off state. Use existing flag infrastructure if present. Default to local testing until release is approved.

**Exit** — A developer can run the inventory twice with identical inputs and results. A reviewer can reproduce the current 2.1 journey. No database writes or public UI changes.

### Phase 1 • Make the syllabus the common reference

1. Build a typed curriculum adapter that joins published topics to approved syllabus points and verified resource associations. Use the identity rules in the quality guide. Explicitly map CAIE and Cambridge, AS and as-level. Test AS, additional A Level and full A Level pathways.
2. Resolve the nine outcomes in 2.1 to stable anchors. Record unmapped material in a staff report. Keep legacy material reachable without claiming it passed review.
3. Provide server reads for course tree, lesson, linked assets and availability counts. Cache only public projections. Define a canonical URL helper and legacy route matrix before changing links.

**Exit** — Changing a display title keeps saved links and attempts. Topic 2.10 sorts after 2.9. Two editions with matching numbers cannot exchange questions accidentally. A withdrawn card loses its link.

### Phase 2 • Remove the overlap

1. Implement the navigation, search, Notes directory, Physics course and chapter specifications in the page guide. Use actual coverage counts. Keep unconverted subjects accessible through Resources.
2. Preserve useful old paths and anchors. Redirect only equivalent destinations. Replace hardcoded subpages with working scoped views or honest availability states. Keep old non-Physics journeys intact.
3. Give each pilot page one main action. Test deep links, browser back, returning students, profile changes and narrow screens. Make complete routes crawlable and private routes non-indexable.

**Exit** — From the homepage, a student with Physics selected can open 2.1 in at most three deliberate actions, or one search selection. They never need to pick the board twice. History papers and other subjects still work.

### Phase 3 • Build the lesson students would choose to use

1. Implement the reader, reading position, quick view, section anchors, glossary links, reporting entry and next-topic footer. Use existing Markdown and maths rendering after verifying the allowed block types. Serve reviewed content from the server. Prototype incomplete blocks only in local fixtures.
2. Build the velocity–time graph described in the page guide, including keyboard controls and a data table. Reuse it for explanations, worked examples and checks. No new hero illustrations.
3. Support a private bookmark for a named section and a return link from the lesson. Keep inline checks hidden until Phase 4. Do not make lesson reading depend on a quiz or login.

**Exit** — A student can explain the difference between slope and area, compare two graphs, switch to quick revision and return to the same section. Works at 320px, with reduced motion, and without dragging.

### Phase 4 • Build a short, complete practice session

1. Implement stable question versions and a shared question renderer. Start with single-answer MCQs and numeric responses with units. Use a small, reviewed local set. Include at least one unseen variant of each targeted misconception.
2. Connect an inline check, five-question topic set, hint, worked solution, result review and fresh retry. Build a direct Practice entry under More with a topic preselected when applicable.
3. Save progress through refresh, keyboard navigation and a failed submit. Separate immediate retries from first-attempt results. Eliminate unrelated fallback material in pilot routes.

**Exit** — The graph journey works through a second question. A wrong answer leads to the exact explanation. A missing question produces an honest alternative. A duplicate submission records one attempt.

### Phase 5 • Make tomorrow useful

1. Implement account progress, guest state and dashboard recommendation rules. Use amendable reading status and immutable attempts. Add the mistake notebook and delayed retry path.
2. Connect existing flashcard schedules, topic links, recent lessons and due practice. Keep each measure clearly named. Add a minimal student control to dismiss or change the current suggestion.
3. Instrument the core journey, test time zones and stale results, and offer an accessible way to return to unfinished work.

**Exit** — With a test clock advanced to tomorrow, Dashboard opens a fresh question for the missed skill. Another student sees none of this activity. A previous card streak and due queue remain accurate.

### Phase 6 • Give reviewers a production workflow

1. Ship the staff coverage view, editor, student preview, reviewer queue, change requests, version history, rollback and issue triage. Make manual authoring work first.
2. Add a bounded AI drafting job for one approved section. Use a separate verification pass, source references, deterministic calculation checks, run limits and a pause switch. Follow the existing Duet patterns where suitable. Do not grant publishing access to automation.
3. Dry-run one lesson and one question set with fixtures. Measure reviewer minutes per approved objective before estimating throughput.

**Exit** — A reviewer can reject a wrong solution, inspect the corrected diff, approve it and restore the prior revision. A later edit cannot inherit approval. Public search and caches change on publish and withdrawal.

### Phase 7 • Finish Kinematics and test the experience

Cover every 2.1 outcome and run the student pilot in the quality guide. Verify all links, labels, examples and scope with a Physics reviewer. Include the experimental and two-dimensional motion outcomes. Record the top three sources of friction, fix them, retest and share a short release decision.

**Exit** — All nine outcomes meet the coverage checklist. The student usability gate passes. The product owner reviews the evidence before expanding generation. Keep the pilot available locally while awaiting publication approval.

### Phase 8 • Complete AS Physics

Expand in batches of one chapter, with the same review gates. First try Dynamics and Waves to test transfer to force diagrams and wave graphs. Then fill the remaining AS theory and practical skills. Add structured response practice, original marking points, worked solutions, mixed revision and the paper workspace. Test Paper 3 data tables, uncertainty, plotting and evaluation separately from theory.

**Exit** — Every AS outcome and practical skill has a verified coverage record or a visible exception. Require zero open exceptions to advertise complete coverage. One withdrawn chapter must leave the rest usable.

### Phase 9 • Complete Physics and decide what scales

Build the additional A Level material and Paper 4 and 5 experiences. Test AS-only, staged and full-course learners. Verify the second syllabus edition independently, including changes in outcomes, data conventions and assessment requirements. Offer optional week planning only after sufficient reviewed material exists. Run a second cohort and compare learning, return visits and editorial effort. Write a go/no-go proposal for the next subject. Do not start another subject automatically.

## End of each Claude session

Leave one short handoff with phase and PR, changed routes, screenshots, test evidence, fixture instructions, known limitations, unresolved academic decisions, safe rollback and the next smallest PR. Link to the next phase. Never mark a page complete based solely on the presence of generated text.
