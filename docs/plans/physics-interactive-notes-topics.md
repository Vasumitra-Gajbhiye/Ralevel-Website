# Topics as data (Phase 2)

A new AS Physics topic can use the existing reader, staff editor and practice bank without a code change. See the [contracts](physics-interactive-notes-contracts.md) for item IDs, loaders and checks, and [topic 2.1](physics-interactive-notes-model-topic.md) for a worked example.

## What changed

- Plans and figures use the same versioned `courseitems` workflow as sections and questions. Only a person with `course-review` can approve a revision. The [figure kit](physics-interactive-notes-figures.md) supplies the drawing.
- An approved plan supplies the lesson outline, evidence, skills, misconceptions, check positions, reserves and smaller steps. The 2.1 seed comes from the existing lesson and bank. Until its first approval the original code frame stays in use. The first change to the seed stores it in the database.
- Students read through `liveCourse`. A pending revision leaves the previous approval in place. Hiding the plan withdraws the lesson and bank. Hiding a required section returns the reader to the older notes.
- Number marking supports AS mechanics, waves, electricity, angles, percentages and unitless ratios. It converts compatible units and judges precision in the unit entered. Use the IDs in `practice/units.ts`. Case distinguishes `N m` from `nm`.

## How to publish a topic

1. Check the edition points and the existing address. A published legacy `Topic` must match the route. The interactive lesson cannot create a new public address.
2. Use the [notes writer](../guides/notes-duet.md) or open `/admin/courses/physics-9702?topic=3.1` and choose **New plan**. Copy every point ID and summary from the edition. Give each section one or more parts. Each part needs a stable goal ID and one idea. Name the evidence for each point in a multi-point section.
3. Submit the JSON with a change note. A reviewer checks the findings, reads the plan and approves it or sends it back. For 3.1 the item page is `/admin/courses/physics-9702/plan/3.1/3.1`.
4. In **Review**, select the topic and **Not written**. Open a section to start with its approved goals in order. Choose the planned link ID when adding a block used by a check or evidence. Submit the full notes and quick revision together.
5. Open each planned check and reserve from **Not written** to keep its assigned ID. Use **New question** for ordinary practice. A reviewer approves each section and question separately.
6. In **Coverage**, check each point has an explanation, a quick revision statement, a worked or visual example, a lesson check, two practice questions and a reserve. The lesson replaces the older notes when the plan and every required section are approved. Coverage reports gaps separately. An unapproved question stays out of the lesson.

## Still to check

The edition contains 145 points across 32 AS topics. Topic 2.1 is source-checked. The other 31 topics still need independent verification against the syllabus and update notice. Automatic checks flag likely multi-task titles. A person must decide whether each part really teaches one idea. A2 routes and syllabus points remain outside this phase.
