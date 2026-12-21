# Physics 9702 · Phase 0 baseline

Guest walkthrough on main `693d873`, using the existing local development data. No student routes changed. Screenshots show the Next development indicator.

| Chromium viewport | Home search | 2.1 reader | Chapter practice |
| --- | --- | --- | --- |
| 1440 × 900 | [No matches](search1440.png) | [Lesson](lesson1440.png) | [Waves fallback](quiz1440.png) |
| 390 × 844 | [No matches](search390.png) | [Lesson](lesson390.png) | Unchecked |

## Repeat the inventory

Run from the root with installed dependencies. The fixture needs no database. Local mode requires the existing development service and content. An empty database cannot reproduce the counts. Neither command seeds data.

```sh
pnpm -s audit:physics --fixture
pnpm -s audit:physics --local > /tmp/physics-first.json
pnpm -s audit:physics --local > /tmp/physics-second.json
cmp /tmp/physics-first.json /tmp/physics-second.json
```

Both modes produced byte-identical results across two runs each. The CLI accepts only these modes. Local reads use direct loopback port 27027 and ralevel_dev, ignoring environment URIs. It reads published Physics 9702 topics and MCQs, approved outlines and live Physics deck metadata. Decks lack a verified code and edition. No accounts, draft decks, reviewer identities or answer keys are returned.

| Local evidence | Interpretation |
| --- | --- |
| Cambridge AS 9702, 32 published topics, one for 2.1 | All 32 lack quick text and trigger a demo/placeholder marker in full text. Inspect individually. 28 positions differ between the current string sort and numeric order. |
| 85 published MCQs across 1.1–1.4 (20, 25, 20, 20) | One repeated normalized stem within a topic. No orphan by course, topic ID and slugs. No Kinematics questions. |
| CAIE AS 9702, 2025–2027, one approved outline with review metadata | Only three points in 7.1 and one in 8.1. Zero verified MCQ links for each. All 85 lack point mappings. Coverage of 2.1 is unknown. |
| Two live Waves decks, eight cards | No evidence of a linked Kinematics deck. |

Counts preserve source labels. Publication alone supplies no edition or review evidence. Objective keys use outline ID, revision, years and point ID. Legacy questions have no reviewed mapping field. Duplicate stems and demo markers are review candidates. A missing quick field does not imply an empty full lesson. Order checks compare the course loader's string sort to numeric order and inspect authored outline sequences.

[Fixtures](../../../apps/website/scripts/physics9702/fixtures.ts) model nine synthetic points, one mapped and one unlinked question, a changed edition, live and missing decks, returning history and an empty guest. Import these in tests only. No academic sign-off is implied.

## Reproduce the journey

Use the repository's development Clerk and public Cloudinary settings, with an existing local database. Keep dev analytics off. Use a signed-out browser at the localhost URL printed by Next.

```sh
MONGODB_URI=mongodb://127.0.0.1:27027/ralevel_dev REDIS_ENABLED=false NEXT_PUBLIC_ENABLE_DEV_ANALYTICS=false pnpm dev
```

1. At `/`, search **9702 velocity time graph**. Both widths show no matches. Replace it with **equations of motion** to find the Physics 9702 result. Search indexes topic metadata and omits named lesson sections.
2. Compare `/notes` with `/learn`. The Notes subject grid leads to `/resources/physics#notes` and topic results link to lessons. Resources lists 36 community notes. Learn repeats the shortcuts and lists the Cambridge AS course.
3. Open `/learn/cambridge/as-level/physics/9702`. Chapter 10 follows 1. Append `/kinematics` for the chapter guide and `/kinematics/equations-of-motion` for 2.1. The title repeats, the reader uses detailed Markdown only and a request for `kinematics/PENDING_IMAGE_URL` returns 404. No graph check or saved review follows.
4. Quick practice opens `/mcq-practice` at subject selection with four static Physics questions. Append `/practice/topic-mcq-questions/set-1` to the **chapter** URL. It offers three Waves questions. The loader selects up to 50 calculations by chapter, ignores set identity, uses positional IDs and substitutes demo data for empty results or errors.
5. Physics flashcards opens `/flashcards/physics` with the two Waves decks. After visiting Resources, practice and decks in the same tab, `/dashboard` offered Physics resources and sign-in for card tracking. No skill-specific follow-up appeared.

Source inspection also found placeholder sets at lesson suffixes `/mcq-practice` and `/theory-practice`, dummy lesson `/flashcards` sets, embedded questions under chapter `/practice/theory-topic-questions/[set]` and a wave example at `/diagrams-explained`. Chapter flashcards read legacy Topic data. Treat these as separate from the live deck library.

## Measurement and handoff

Dev analytics stayed disabled. Existing adjacent hooks include `resource_link_clicked` and `glossary_term_searched`. No named pilot events were observed. Lesson opens, view changes, check submissions, feedback, set starts/completions, delayed returns, dashboard clicks, active time, retention, accuracy and reviewer effort are unknown.

One direct navigation per viewport gave DOMContentLoaded at 4,367 ms desktop (cold compilation) and 271 ms mobile (warm server). Resource Timing summed 8,021,160 and 8,021,265 transferred bytes respectively for URLs containing .js after 2.6 seconds. These development samples include tooling. Production bundle size and comparable production timings remain unknown.

Lint, typecheck and default tests passed (414 website, 8 bot, 154 skipped). No database suite, account walkthrough, completed session, accessibility matrix or student study ran. No data changes. The graph journey cannot be completed on this base.

The unused [server guard](../../../apps/website/src/lib/physics9702/pilot.ts) accepts only Cambridge AS Physics 9702 exam year 2027 in development outside Vercel with `PHYSICS_9702_PILOT=local`. Leave unset to disable. Reverting this PR needs no data rollback.

[Phase 1](../physics-9702.md#phase-1--make-the-syllabus-the-common-reference) needs a Physics reviewer to verify the missing nine 2.1 identifiers and source edition before approving a snapshot and associations. Keep legacy material unverified meanwhile.
