# How to ask an AI for a figure

For the people running r/alevel. Agents that work inside this repo find the guide by themselves, but a good request still makes a big difference.

## Copy and paste

Notes:

> Read tools/figures/README.md and follow it. Make a notes figure for **[subject and topic]**. The one thing it must show: **[one sentence]**. Facts and values to use: **[list, or "work them out and show me"]**. Show me the picture before you put it on the site.

A practice question:

> Read tools/figures/README.md and follow it. Make a question figure for this question: **[paste the question]**. The answer is **[answer]**; the figure must not give it away. Show me the picture first.

A flashcard:

> Read tools/figures/README.md and follow it. Make the front and back pictures for this card. Front: **[text]**. Back: **[text]**. Show me both.

Many at once:

> Read tools/figures/README.md and follow it. Make these figures one at a time, finishing every step for one before starting the next: **[list]**. Then show me all the pictures on one sheet and tell me which you are least sure of.

An AI that can't open this repo (a chat window, or a flashcard agent): paste in [without-the-kit.md](without-the-kit.md) first.

## Say these; skip the rest

Do say: where it goes, the one point, the facts, the answer to hide. Don't describe colours, fonts or layout; the guide decides those, and a wish such as "make it pop" pulls the AI away from it.

If you don't like a result, name the thing that is wrong ("the arrow should point down the slope", "too crowded: drop the timer"). "Try again" gives you a different figure, not a better one.

## What to check yourself

The machine checks sizes, colours, overlaps, contrast, stray numbers and answers on show. The AI checks its own picture against a list. Neither is a subject expert. Before a figure goes live, someone who knows the topic should check two things: **is it true**, and **does it make the point**.

## Why it works this way

An AI asked to "follow our style" from a written description drifts: it invents colours, lays words over lines, and makes up values that look plausible. So as little as possible is left to memory or taste.

| What goes wrong with AI drawings | What stops it here |
| --- | --- |
| Style drifts from one figure to the next | It never sets a font, colour code or line width. The parts carry the style |
| The wrong style in the wrong place | `use` picks the style. There is no setting for it |
| Colours that mean nothing, or change meaning | One table of meanings, a brief that must state them, and arrows whose colour comes from the quantity |
| Words over lines, off the edge, or too small | Measured by the checker from the real letter shapes |
| Made-up values | Every number on the figure needs a source in the brief |
| The answer visible in a question | The answer is declared, and searched for in the picture and its description |
| Curves and arrows that look about right | Graphs are drawn from functions, motion from equations |
| "Done" without looking | It gets a proof picture and must answer seven questions about it |
| A blank page | It starts from the closest of more than 60 finished figures |
| A long guide that gets forgotten | One page to read first. The rest is looked up when needed, and the checker's messages say how to fix each fault |

If the same slip appears twice in figures you see, don't add a sentence to the guide. Ask for a check, a part or an example that makes it impossible.
