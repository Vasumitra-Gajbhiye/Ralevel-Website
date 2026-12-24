---
name: draw-figure
description: Draws any picture for r/alevel in the house style - diagrams, graphs, circuits, apparatus, molecules, cells, topic covers, flashcard pictures and practice-question figures. Use it whenever a task needs a new figure, illustration, chart, icon or SVG for notes, lessons, flashcards or questions, or a change to one, even if the user only says "add a diagram" or "make it visual".
---

# Draw a figure

Read `tools/figures/README.md` from top to bottom now, then follow its six steps. Don't write SVG, pick colours or choose fonts yourself: the kit there does that.

In short:

1. `use` decides the style. Notes, flashcards and covers are Desk ink; practice questions are Two-ink plate.
2. Write the brief, then start from the closest example: `node tools/figures/fig.mjs list`, then `new <id> --use <use> --like <example id>`.
3. `node tools/figures/fig.mjs build <id>`, fix what it reports, **open the proof picture** and answer the seven questions in step 5 of the README. Repeat until all are yes.
4. Report the point, a caption, where each number came from, and what you're unsure of.

A figure isn't finished until it passes the checker and you have looked at it.
