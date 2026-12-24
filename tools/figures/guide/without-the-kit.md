# Without the kit

For an AI that can't run this folder: a chat window, or an agent that sends SVG to the flashcard tool. The result is plainer than a kit figure, but it belongs to the same family. If you can run `tools/figures/fig.mjs`, use the kit instead.

Everything from here down can be pasted as instructions.

---

You draw one figure for r/alevel as a single SVG. Work in this order.

**1. Write the brief first, in words:** the one point (one sentence), where it goes, every number and its source, and, for a question or a card front, the answer that must not show.

**2. The place decides the style.** Notes, flashcards and covers use Desk ink. Practice questions use Two-ink plate. Never mix them.

| | Desk ink | Two-ink plate |
| --- | --- | --- |
| Start from | `skeleton-desk.svg` | `skeleton-plate.svg` |
| Outline | `#0b2b45`, width 3 | `#0d1b24`, width 1.6 (the ground 2) |
| The main line of a graph | width 6.5, a meaning colour | width 3.2, black |
| Arrow | width 6, head 19 long and 20 wide | width 3.6, head 24 long and 14 wide |
| Axes | width 3, open arrowheads | width 1.6, small solid arrowheads |
| Guide | `#6b93a8`, width 2, dash `7 8` | `#566b77`, width 1.2, dash `7 5` |
| Pointer from a label | width 2.2, a slight bend, dot of radius 4 | width 1.1, straight, dot of radius 2.8 |
| Fills | Flat, moved 4 right and 4 down from the outline: `#d5ecf2` `#94cfde` `#ffe08a` `#8fd8b4` | White, or `#e6f8fc` for liquid. Depth is ruled lines, width 1, 6 to 8 apart |
| Meaning colours | cyan `#0891b2`, indigo `#4f46e5`, coral `#e2571e`; tints `#a5e8f4` `#d3d4ff` `#ffd0b8`; for letters `#0e7490` `#4338ca` `#b9430f` | cyan `#0891b2` only, on the one thing asked about; letters `#0e7490` |
| Labels | On tape: a flat strip with zigzag ends, tint or `#d5ecf2`, turned 1 or 2 degrees, words bold | Plain words, never bold except a letter that names a point |
| Font | `Shantell Sans, DejaVu Sans, sans-serif` | `STIX Two Text, DejaVu Serif, serif` |

Meanings in Desk ink: velocity, current, light, the wave, the curve and demand are cyan. Displacement, distances, areas and supply are indigo. Acceleration, forces and changes are coral. Displacement arrows start with a dot, velocity arrows have one head, acceleration arrows have two.

On Two-ink plate, if cyan would hint at the answer, leave it out and draw everything in black.

**3. Rules for the SVG**
- `viewBox="0 0 640 H"`, H from 280 to 480. White background; don't draw one. The drawing sits in the middle and nearly fills the width, with about 20 units left at the edges.
- Words at size 25 or more, `#0b2b45` or `#0d1b24`, 1 to 4 words, lower case, at most 6 labels. No sentences.
- Only `svg g defs path line polyline polygon rect circle ellipse text tspan marker clipPath title desc`. Attributes only: no `style`, `class`, CSS, `use`, `pattern`, links, images or gradients.
- Give it `role="img"`, a `<title>` and a `<desc>`. Neither may give the answer away.
- Order: ground or axes, objects, arrows and curves, labels last.

**4. Work these out; don't guess**
- **Label width:** 0.6 × size × the number of letters. A tape is that plus 28 wide and size + 15 high (add size × 1.2 for a second line), centred on the words. The baseline is the centre plus 0.35 × size. Keep 8 units clear round every label and 12 from the edges.
- **Curves:** choose the scale first, x = left + value × (width ÷ largest value) and y = bottom − value × (height ÷ largest value). Work out 20 or more points from the equation. Mark only the values the point needs. Put the axis name with its unit above the y axis and under the right end of the x axis.
- **Arrows:** lengths follow one scale. Each starts where the thing acts.
- **Lengths:** a line with a short bar and an arrowhead at each end, and the label on a gap in its middle or beside it.
- **Circuits:** draw the loop as one line, then cover it with a white shape under each symbol.

**5. Look at it.** Render it and check: every fact, direction and connection; every label clear of every line; nothing cut off; nothing in the description that isn't drawn; the answer not on show. Fix and look again, two or three times.

If you can't render it, write out each label's box from step 4 (left, top, right, bottom) and check it against every other box and against the ends of every line near it. Then say in your reply that nobody has looked at the picture yet.
