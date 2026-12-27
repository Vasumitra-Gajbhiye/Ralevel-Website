# Drawing figures for r/alevel

Read this whole page before you draw anything. It is written for an AI (Claude, Codex or another) that makes a picture for the site: a diagram, graph, circuit, cover, or a picture on a flashcard or a practice question.

You don't write SVG by hand and you don't choose fonts, colours or line widths. You write a short **brief**, start from the **closest example**, and arrange **ready-made parts**. A **checker** measures the result, and then **you look at the picture**.

## 1. The use decides the style

| You are making a picture for | `use` | Style | What it looks like |
| --- | --- | --- | --- |
| Notes and lessons | `notes` | Desk ink | Hand-inked navy lines, colour printed slightly off the outline, labels on torn tape |
| Flashcards | `flashcard` | Desk ink | The same, with bigger words and fewer of them |
| A topic's cover | `cover` | Desk ink | A scene on a student's desk, 1200 × 420 |
| Practice questions | `question` | Two-ink plate | An engraved exam figure: fine black lines and one cyan |
| A question set's cover | `question-cover` | Two-ink plate | The same, 1200 × 420 |

You never pick the style yourself; `use` does. Never mix the two in one figure.

Don't draw a figure for a table, an equation or a list. Those are HTML and KaTeX on the page. Don't draw one that only decorates.

## 2. The steps

Run everything from the repo root. If the first command says the image library is missing, run `pnpm install` once.

### Step 1. Write the brief

Answer these before you think about shapes. They are fields in the figure's file, and the checker reads them.

| Field | What to write |
| --- | --- |
| `id` | Lower-case words with hyphens. The file has the same name. Questions start with `q-`, flashcards with `card-`, covers with `cover-` |
| `use` | One from the table above |
| `subject` | Subject, code and topic: `"Physics 9702, waves"`. If you weren't told the code, leave the code out |
| `recipe` | The kind of figure, from [guide/recipes.md](guide/recipes.md) |
| `point` | One sentence, 25 words or fewer: the one thing a student gets from this figure. If you need "and also", make two figures. For a question, write what it asks: `"Find the stopping distance."` |
| `title` | 1 to 12 words |
| `desc` | 40 to 420 characters for a student who can't see it: what is drawn and how it is arranged. Describe only what is really there |
| `colours` | Desk ink only. What cyan, indigo and coral each stand for here: `{ cyan: "velocity" }`. One colour, one meaning |
| `focus` | Two-ink plate only. The one thing cyan points to, or `"nothing"`. How to choose: [guide/two-ink-plate.md](guide/two-ink-plate.md) |
| `answer` | Questions, and the front of a flashcard. Everything the student has to work out: `["24 m", "24.2"]`. For "describe" or "explain", list the words that would give it away: `["increases", "oxidised"]`. None of it may show in the picture, the title or the description |
| `numbers` | Every number in a label, with its source: `{ "12 m": "given in the question", "8 V": "12 × 4 ÷ (2 + 4)" }`. The marks on an axis don't need one. If you can't say where a number comes from, leave it out |

### Step 2. Find the closest example

```sh
node tools/figures/fig.mjs list              # all of them, with the point each one makes
node tools/figures/fig.mjs list circuit      # search by word
```

Look at the pictures of your style in [guide/pictures](guide/pictures): `examples-desk-*.png`, or `examples-plate-*.png`. Then open the source of the closest example, in `examples/desk` or `examples/plate`. Choose by the **kind of figure** (its recipe), not by subject: a supply and demand diagram and a velocity graph are the same recipe family.

### Step 3. Start from it

```sh
node tools/figures/fig.mjs new q-lamp-circuit --use question --like q-internal-resistance
```

This copies the example's drawing into `figures/` under your brief, with a `TODO` in every field you need. Fill those in first. The build fails until they are gone.

### Step 4. Draw

Read your style's page once: [guide/desk-ink.md](guide/desk-ink.md) or [guide/two-ink-plate.md](guide/two-ink-plate.md). Find your figure in [guide/recipes.md](guide/recipes.md). Look parts up in [guide/parts.md](guide/parts.md), or see them in `guide/pictures/parts-desk-*.png` (or `parts-plate-…`).

`draw: ({ plot, arrow, name }) => [ … ]` takes the parts it needs by name and returns a list. Add each part you use to that first list. Things later in the returned list are in front. Work in this order:

1. Ground, axes or the main outline.
2. The objects.
3. The lines that carry the meaning: curves, arrows.
4. Labels, last.

These rules matter most:

1. **Work positions out; don't guess them.** Curves come from a function through `plot()`. For a graph everyone sketches (an enzyme and temperature, a titration, cost curves, decay), use the true shape in `curves`; don't make one up. Arrows that share a scale get their lengths from one number. If two things meet, write their shared point once and use it twice.
2. **Say it with a part if a part exists.** Draw your own object only from `shape`, `blob`, `line` and `curve`, inside the figure file.
3. **Give a quantity its own arrow:** `arrow(a, b, "velocity")`. The colour and the head come with it.
4. **Labels are 1 to 4 words, in lower case.** Five is the most the checker allows. The sentence goes in the caption on the page.
5. **Put labels in empty space.** If a label isn't beside its thing, use `name()`, which draws the pointer.
6. **Leave things out.** Each object and label must help the point. Take away anything the student wouldn't miss.
7. **Never invent a fact.** No made-up readings, dates, marks or exam-board claims. If the brief you were given is missing one, ask.

### Step 5. Build it, then look at it

```sh
node tools/figures/fig.mjs build q-lamp-circuit
```

Fix every numbered line and build again. Then **open the picture it names** (`tools/figures/out/<id>.proof.png`). It shows the figure large, at phone size and without colour. Passing the checker isn't enough: it can't tell a wrong circuit from a right one.

Answer each question with what you see, not what you meant to draw:

1. **The point.** With the caption covered, would a student get the point in five seconds?
2. **The facts.** Check every object, direction, connection, order and value against the subject. Follow each wire. Count each atom's bonds. Read each value off its axis. Does each curve bend the right way at every part? Does each arrow start and end where it should?
3. **The description.** Is everything in `desc` really there?
4. **The words.** Is each label clearly beside its own thing? Are they all readable in the phone-size picture?
5. **Without colour.** In the grey picture, can you still tell the lines apart?
6. **The answer.** For a question or a card front: could a student read the answer off the figure, count it, or measure it, when the question wants it worked out?
7. **The family.** Put it beside the pictures of its style. Does it look like one of them? If it looks emptier, messier or busier, say why and fix that.

If any answer is no, change the drawing and go back to the start of this step. Expect two to four rounds; a first try is rarely right. If a label still won't fit after three tries, the figure holds too much: cut a label or make the canvas taller.

### Step 6. Save it and say what you did

```sh
node tools/figures/fig.mjs build q-lamp-circuit --to <folder>   # writes the finished .svg (and a .png for a flashcard)
node tools/figures/fig.mjs check                                # every figure still passes
```

`<folder>` is wherever the page or person needs the file. If nobody said, leave `--to` out and link the picture in `tools/figures/out`. Keep the source file in `figures/`: that is what gets committed and changed later. If `check` reports a figure you didn't touch, say so and leave it alone.

In your reply, give the `point`, the caption you suggest, where each number came from, and anything you weren't sure of.

## 3. Where the finished file goes

The `.svg` needs no font and no stylesheet. Use it as an image, with `desc` as the alt text.

| Place | How it goes in today |
| --- | --- |
| Lesson notes | A figure block takes an old React figure or a saved figure record. Records are drawn from JSON by the server: see [the figures contract](../../docs/plans/physics-interactive-notes-contracts.md#figures) |
| Flashcards | Upload the `.png` through the card editor. The website's own drawing tool for agents (`preview_diagram`) also accepts the `.svg` |
| Practice questions | A question or choice takes `picture: { id, revision }`, pointing at a saved figure record with `use: "question"` |

## 4. Stop and ask when

- a fact, value or direction isn't in what you were given and you can't work it out;
- the figure needs a new colour, a new arrow, or a third style;
- the picture would copy a figure from Save My Exams, a textbook or a past paper. Those belong to other people. Draw our own from the facts;
- the checker is wrong. Say so and show the case. Never edit `kit/` to get a figure through.

## 5. What is where

| Path | What it is |
| --- | --- |
| `guide/desk-ink.md`, `guide/two-ink-plate.md` | The two styles, rule by rule |
| `guide/recipes.md` | Which example to copy for which kind of figure, and how to lay it out |
| `guide/parts.md` | Every function you can call |
| `guide/mistakes.md` | What goes wrong, and each checker message with its fix |
| `guide/without-the-kit.md` | For an AI that can't run this folder |
| `guide/how-to-ask.md` | For people: how to ask an AI for a figure |
| `guide/pictures/` | Every example and every part, as pictures |
| `examples/` | The example figures, 26 or more in each style. Copy them; don't change them |
| `figures/` | Figures made for the site |
| `kit/` | The parts, colours, letters and checker. Change these only when asked to change the style itself |
