# Interactive notes at scale: Physics first

Students like topic 2.1. This plan turns what we did by hand for 2.1 into a pipeline: an AI writes a whole topic through an MCP server (notes, questions in between, figures, interactive diagrams and tweakable formulas), a second AI checks it blind, and the owner signs it off. Physics AS comes first; the same pipeline then takes A2 and other subjects.

Status: plan only. Nothing here is built.

## What the owner decided (2026-12-27)

| Question | Answer |
| --- | --- |
| Who signs off a topic before students see it? | The owner, per topic, after a blind check by a second AI. As with 2.1, the approval note says no Physics teacher has checked it |
| How does the AI make interactives? | It configures a fixed kit of widgets we build once. It never writes code that runs on a student's device |
| What does the first rollout cover? | One chapter as a trial (Dynamics, 3.1 to 3.3), then the rest of AS in parallel. A2 after that |
| Reader look ("more like a Medium post") | Wanted, not urgent. It is Phase 7 and can run at any time |
| Where do syllabus points come from? | Cambridge's own syllabus on the web (links in Phase 0) |
| Who runs the writer? | Scheduled Claude routines through a connector, as flashcards do |
| A daily cap on runs? | No. The per-run limits and the admin pause switch are the only brakes |
| Do students see "not checked by a Physics teacher"? | No. It stays in staff records only, as now |

Kinematics has only one topic (2.1), so Dynamics is the trial chapter.

## Where we start from

**Already there**

- Lesson sections and questions are versioned records (`courseitems`) with automatic checks, a staff editor, review and approval. Students only ever see approved revisions.
- A drafting MCP server exists at `/api/agent/v1/courses/mcp` with four tools (`start_run`, `next_task`, `save_draft`, `save_solution`). It only runs in local development, writes one section or three questions per job, and has never been used by a real AI.
- The flashcards MCP is live and is the pattern we already operate (`docs/guides/flashcards-duet.md`).
- Brillprep's `brillprep-originals` server is the best model for the loop: the server hands out work, a dry-run check returns every error before anything is saved, a different run checks blind, and only a person publishes.
- The figure guide and drawing kit (Desk ink for notes, Two-ink plate for practice questions) are written, in PR #81, not merged.

**What stops an AI writing topic 3.1 today**

| Gap | Detail |
| --- | --- |
| A topic needs code | Syllabus points, the section plan, skills, misconceptions and where checks sit are TypeScript files. Only 2.1 has them; the other 75 topics have no syllabus points written out |
| Figures need code | A lesson can only show one of seven hand-coded React figures. A kit figure cannot be shown in a lesson, and a question has no picture at all |
| One interactive | The velocity-time graph explorer is the only widget, and it only does one straight line. There is no tweakable formula |
| Kinematics-only questions | Units stop at m, s, m/s, m/s². No N, J, W, Pa, V, A, Ω, Hz |
| Physics 2.1 is hardcoded | In the pilot switch, the staff pages, the drafts page and the agent's instructions |
| The MCP is off in production | And it shares the flashcards key |

## The design in one page

**A topic is five kinds of record**, all drafted through the MCP and all reviewed the same way:

1. **Plan**: the syllabus points, the sections and parts, the skills and misconceptions, and which question follows which part. New.
2. **Sections**: the notes, as blocks. Exists.
3. **Questions**: the checks between parts and the practice bank. Exists; gains pictures and units.
4. **Figures**: a drawing made from the kit, stored with its source so it can be redrawn. New.
5. **Interactives**: settings for a kit widget, placed in a section as a block. New.

**The loop the AI follows**, copied from brillprep-originals:

1. Staff queue topics on an admin page. Nothing starts without that.
2. A run calls `start_run`, then `next_task` until told to stop. The server chooses the work and leases it, so parallel runs never collide.
3. Tasks arrive in order for each topic: plan, then sections, then questions. Each task carries what the writer needs: the syllabus points, the approved plan, the old notes on the topic, neighbouring approved lessons for tone, and the reasons staff sent earlier drafts back.
4. The writer uses helper tools while drafting, then a dry run that returns every problem at once, then a submit that can only create a draft.
5. A different run gets a `check` task: it solves every question blind, works every example again, and reads the notes against the syllabus points.
6. The owner reads the topic in preview and approves or sends back. Sent-back reasons feed the next draft.

**Tools** (names may change in build):

| Group | Tools |
| --- | --- |
| Loop | `start_run`, `next_task`, `run_status`, `stop_run` |
| Guidance | `get_instructions` (by kind), `get_examples` (2.1 as the model answer), `get_topic` (points, plan, old notes, what exists) |
| Helpers | `calculate` (exact sums with data-sheet constants), `draw_figure` (returns the picture to look at, stores nothing), `preview_interactive` (returns a picture and its values table) |
| Dry run | `check_plan`, `check_section`, `check_question`: errors that block, warnings that don't, and a `checkId` |
| Save | `submit_plan`, `submit_section`, `submit_question`, `submit_figure`: draft only, needs a `checkId` |
| Blind check | `submit_blind_answer`, `record_check` |

There is no approve, publish or hide tool, and a test asserts that.

**Figures.** The AI sends a description of the figure in kit parts, not SVG and not code. The server draws it, runs the kit's checker (labels, contrast, overlaps, answer leaks), and sends back a picture for the AI to look at before it saves. Notes get Desk ink; question pictures get Two-ink plate; the server picks the style from where the figure is used, so the AI cannot mix them up.

**Interactives.** Each widget kind has a settings schema, a renderer, and checks. Every one works by keyboard, has a values table and a text equivalent, fits a phone, and can open with a "predict first" question, as the graph explorer does today. Formulas the AI supplies are run by the same safe calculator that checks number answers; nothing the AI writes is executed as code.

First kit, chosen to cover most of AS:

| Widget | What a student does | Used in |
| --- | --- | --- |
| Formula explorer | Moves sliders for each quantity and watches the result and the working change. Can hold one quantity fixed | Almost every topic |
| Graph explorer | Changes values and watches a curve respond; reads gradient and area. Generalises today's velocity-time explorer | 2, 3, 5, 6, 9 |
| Vector board | Drags vectors to add or resolve them | 1, 3, 4 |
| Step-through figure | Steps through a kit figure one stage at a time | Derivations, experiments |

Added when their chapter comes up: balance and moments (4), collisions (3), wave and phase (7), superposition and stationary waves (8), circuit and potential divider (9, 10). When no widget fits, the AI uses a figure and records what it wanted, so we know which widget to build next.

**What "done" means for a topic.** For every syllabus point: an explanation, a quick-revision point, a worked or visual example, a check after the part, two practice questions and one held in reserve. New: every spatial idea has a figure, every formula has its condition and a formula explorer, and each section has at least one interactive where a kit widget fits. The coverage page already counts the first list; it gains the second.

## Phases

```mermaid
flowchart LR
  P0[0 Ground work] --> P1[1 Shared contracts]
  P1 --> P2[2 Topics as data]
  P1 --> P3[3 Figures as data]
  P1 --> P4[4 Interactive kit]
  P1 --> P5[5 Notes MCP]
  P2 --> P6[6 Trial: Dynamics]
  P3 --> P6
  P4 --> P6
  P5 --> P6
  P6 --> P8[8 Rest of AS, chapters in parallel]
  P8 --> P9[9 A2 and other subjects]
  P7[7 Minimal reader] -.any time.-> P8
```

### Phase 0: Ground work (small)

- Merge the figures guide and kit (PR #81).
- Take syllabus points from Cambridge's site: the [2025 to 2027 syllabus](https://www.cambridgeinternational.org/Images/664565-2025-2027-syllabus.pdf) and its [update notice](https://www.cambridgeinternational.org/Images/766563-2025-2027-syllabus-update.pdf), both linked from the [9702 page](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-international-as-and-a-level-physics-9702/). Read the update notice first and confirm which version is current. The PDFs are Cambridge's copyright: read them, write our own summaries of each point, and never commit them. The repo only has points for 2.1, 7.1 and 8.1 today.
- Write down 2.1 as the model answer: which blocks it uses and why, so `get_examples` has something true to serve.

### Phase 1: Shared contracts (small, must land first)

The four tracks after this all touch the same few files today (`lessons/types.ts`, `content/schema.ts`, `LessonBlocks.tsx`, the editor list). This phase removes that collision.

- A block registry: each block kind lives in one folder with its type, schema, checks, renderer and editor form. Adding a kind stops meaning four edits in shared files.
- Agree the shapes, as types and schemas only: the plan record, the figure record, the interactive block, the picture field on a question.
- A course setting in place of the hardcoded "Physics 9702, topic 2.1".

Exit: existing 2.1 renders exactly as before, and the tests pass.

### Phases 2 to 5: four tracks in parallel

These can be four sessions or four people at once. Each is a few small PRs.

**Phase 2: Topics as data**

- Plan records in `courseitems`: syllabus points, sections and parts, skills, misconceptions, check placement, reserves. 2.1's code files become the first plan record.
- Syllabus points for all 32 AS topics, transcribed from the PDF by one run and checked against it by another, then approved by the owner. A2 waits.
- Staff pages (review list, coverage, drafts, map) work for any topic.
- A topic with an approved lesson replaces its older one-page notes at the same address; without one, the older notes stay.
- Units and quantities for all of AS in number questions.

**Phase 3: Figures as data**

- A figure description the kit can draw on the server, with the checker run on every draw.
- Figure records with source, drawn SVG and a text description; served as inline SVG.
- `figure` blocks point at a figure record. Questions and choices gain an optional picture.
- Redraw the seven 2.1 figures in Desk ink, so the model topic matches the guide.
- Update the flashcard agent's drawing rules to the same kit (small, optional here).

**Phase 4: Interactive kit**

- The safe calculator shared by widgets, `calculate` and number marking.
- The four first widgets, each with schema, checks (ranges sensible, result matches the formula, units consistent), keyboard use, values table, phone layout and "predict first".
- A staff gallery page showing every widget with sample settings: the same samples `get_examples` serves.
- Move the velocity-time explorer onto the graph explorer once it can do everything the old one does.

**Phase 5: The notes MCP**

Built against Phase 1's shapes, so it does not wait for 2 to 4; tools switch on as each track lands.

- Extend the existing courses server to the tool list above. Rules stay in one module with the MCP as a thin layer, as in brillprep.
- Its own key, separate from flashcards, and switched on in production behind an admin pause switch.
- The admin queue: pick topics, see each one's stage, pause everything.
- Instructions per kind, short, with examples that are tested to pass the dry run.
- Limits per run (topics, checks, tokens), leases that expire, and a record of every status change.
- KaTeX is checked in the dry run, so broken maths never reaches review.
- An end-to-end test that drives the real MCP with a headless AI against a local database.

Exit for 2 to 5 together: on a local database, an AI run writes one invented test topic from an empty plan to "waiting for review" with at least one figure and one interactive, and a second run checks it, with no code change.

### Phase 6: Trial chapter, Dynamics (3.1 to 3.3)

- Run the three topics through the real pipeline: plan first, owner approves the plan, then sections and questions.
- The owner reads each topic in preview and approves or sends back.
- Keep a list of every place the AI went wrong and fix the cause: a check, an example or a kit part, not another sentence of instructions.
- Add the collisions widget here if the plans ask for it.

Exit: all three topics live, and the owner's send-back rate is low enough that reading 28 more topics is realistic. If it is not, fix the pipeline before Phase 8.

### Phase 7: Minimal reader (independent, any time after Phase 1)

A calmer reading page: one narrow column, larger type, less chrome, figures and widgets given room. No content or data changes, so it cannot block or be blocked by the rest. Needs a prototype for the owner to pick from first.

### Phase 8: The rest of AS, chapters in parallel

28 topics in nine chapters. Chapters are independent, so several runs work at once; the limit is how fast the owner can read, not how fast the AI writes.

| Wave | Chapters | Widget to add first |
| --- | --- | --- |
| A | 1 Physical quantities, 4 Forces, 5 Work and energy, 6 Deformation | Balance and moments |
| B | 7 Waves, 8 Superposition | Wave and phase, superposition |
| C | 9 Electricity, 10 D.C. circuits, 11 Particle physics | Circuit and potential divider |

Each wave's widgets are built while the previous wave is in review. Plans for a whole wave are approved before any notes are written, because a wrong plan wastes everything after it.

### Phase 9: A2 and other subjects

- A2: page addresses and syllabus points for chapters 12 to 25, then the same waves.
- Another subject: a new course setting, its syllabus map, its units, and whatever widgets it needs (Chemistry and Maths will want different ones). The pipeline itself should need no change; if it does, that is a Phase 1 mistake to fix.
- Not in this plan: marked written answers and structured questions, the paper workspace, and Paper 3 and 5 practical skills. They were in the old Phase 8 and 9 and still need their own plan.

## Risks

| Risk | What we do about it |
| --- | --- |
| Wrong physics goes live, since no teacher reads it | Blind check by a second run, every sum worked again by the server, approval notes stay honest, and the report button stays on every page |
| The owner becomes the bottleneck | Approve plans early, show the checker's report and a diff beside the preview, and let Phase 6 measure how long a topic takes to read |
| The kit description cannot express a figure the AI needs | The AI records what it wanted; we add a kit part. Never fall back to hand-written SVG |
| Interactives that look right but teach something false | Widget checks tie every displayed value to the formula; "predict first" answers are worked out by the server, not trusted |
| Draft text leaking into public files | Unchanged rule: drafts live in the database and never in client code |
| Copying exam board wording | Unchanged rule: original writing only, with the similarity check extended to notes |
