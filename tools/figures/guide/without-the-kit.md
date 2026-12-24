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
| Outline | `#0b2b45`, width 3 | `#0d1b24`, width 1.6 |
| The main line | width 6.5, a meaning colour | width 3.2, black |
| Guide | `#6b93a8`, width 2, dash `7 8` | `#566b77`, width 1.2, dash `7 5` |
| Fills | Flat, moved 4 right and 4 down from the outline: `#d5ecf2` `#94cfde` `#ffe08a` `#8fd8b4` | White, or `#e6f8fc` for liquid. Depth is ruled lines, width 1, gap 6 |
| Meaning colours | cyan `#0891b2`, indigo `#4f46e5`, coral `#e2571e`; tints `#a5e8f4` `#d3d4ff` `#ffd0b8`; for letters `#0e7490` `#4338ca` `#b9430f` | cyan `#0891b2` only, on the one thing asked about; letters `#0e7490` |
| Labels | On a flat strip with zigzag ends, tint or `#d5ecf2`, turned 1 or 2 degrees | Plain, with a thin straight pointer ending in a dot |
| Font | `Shantell Sans, DejaVu Sans, sans-serif` | `STIX Two Text, DejaVu Serif, serif` |

Meanings in Desk ink: velocity, current, the wave, the curve and demand are cyan. Displacement, distances, areas and supply are indigo. Acceleration, forces and changes are coral. Displacement arrows start with a dot, velocity arrows have one head, acceleration arrows have two.

**3. Rules for the SVG**
- `viewBox="0 0 640 H"`, H from 280 to 480. White background; don't draw one.
- Words at size 25 or more, `#0b2b45` or `#0d1b24`, 1 to 4 words, lower case, at most 6 labels. No sentences.
- Only `svg g defs path line polyline polygon rect circle ellipse text tspan marker clipPath title desc`. Attributes only: no `style`, `class`, CSS, `use`, `pattern`, links, images or gradients.
- Give it `role="img"`, a `<title>` and a `<desc>` that doesn't give the answer away.
- Allow 0.6 × size for the width of each letter. Keep 8 units clear round every label, and 12 units from the edges.
- Work out every point on a curve from its equation. Arrow lengths follow one scale.

**4. Look at it.** Render it and check: every fact, direction and connection; every label clear of every line; nothing cut off; nothing in the description that isn't drawn; the answer not on show. Fix and look again, two or three times.
