# How Physics 2.1 is built

This describes the latest lesson in code, revision 4 of Equations of motion. It makes no claim about which revisions are live. The edition maps nine syllabus points to five sections. Its evidence names the explanation and a worked or visual example for each point, words to look for in quick revision and, where appropriate, a task to do on paper.

## What the student does

One opening question frames the lesson. Every section starts with a `goal`. Each goal starts a page, gives it a stable ID and title, and describes the size of the task in words. The blocks up to the next goal belong to that page. Thirteen of the fourteen pages close with an “In short” summary from the goal's `done` field. The last page returns to the opening question.

An `ask` invites a decision before the student reveals the answer. It is unmarked. A `text` block can include a table, maths or glossary links. A `formula` pairs a relationship with its conditions. A `figure` has a caption directing attention to the relevant detail. A `trap` explains a likely mistake. An `example` shows the problem before revealing the working and answer. All three `steps` blocks ask for work on paper first, then reveal the method and a checklist. The single `motion-graph` asks for a prediction, gives feedback for each choice and invites the student to change the graph.

## Reading order and checks

Each row starts after its goal. A star marks the block immediately followed by the named bank question. A check can come before the end of a page. The table uses the current section revisions.

| Section | Part ID | Blocks in order | Check |
| --- | --- | --- | --- |
| Quantities | path-and-finish | ask → text → figure → formula → example ★ | p21-swimmer |
| Quantities | quantities-and-signs | text → formula → trap | — |
| Motion graphs | area-and-direction | text → motion-graph ★ → trap → example | p21-robot |
| Motion graphs | velocity-and-position | ask → text | — |
| Motion graphs | gradient-and-acceleration | text → text ★ | p21-scooter-parts |
| Motion graphs | one-journey-three-graphs | figure → text ★ → steps | p21-robot-route |
| Motion graphs | curves-and-tangents | text → figure → text ★ | p21-tangent-cyclist |
| Equations | choose-and-solve | text → ask → text → example ★ | p21-overtake |
| Equations | derive-the-equations | steps → figure → trap ★ | p21-derive-final |
| Free fall | over-the-top | text → ask → trap → example ★ | p21-highest-point |
| Free fall | measure-g | text → figure → steps → example → trap ★ | p21-g-axes |
| Projectiles | same-time-to-fall | ask → text → figure → trap ★ → example | p21-two-marbles |
| Projectiles | at-an-angle | text → figure → example ★ | p21-kicked-ball |
| Projectiles | before-you-go | ask | — |

The eleven checks live in the question bank. Each names a question and a section. The placement rule first tries the newer anchor in `from` when the **section's** revision has reached its threshold. Otherwise it uses the original `after` block if present, falling back to the section end. The graph also has a direct invitation to its check. The bank keeps one question in reserve for each of fourteen skills. Two skills have smaller, unmarked follow-ups after repeated misses.

## Quick revision

Each section has its own short list of points, one common mistake and a recall prompt with a hidden answer. Three sections also repeat a captioned figure. Motion graphs compares three graphs, equations shows the split area and projectiles shows an angled launch. The full lesson and quick revision share the same section revision.

## Sources in the repository

Under `apps/website/src/lib/course`, see `editions/physics-9702-2025-2027.ts` for the map, `lessons/physics-9702-2-1.r3.ts` for the page order and `.r4.ts` for the wording change. Earlier revisions supply the retained blocks. See `questions/physics-9702-2-1.ts` for the bank and `questions/placed.ts` for the placement rule.
