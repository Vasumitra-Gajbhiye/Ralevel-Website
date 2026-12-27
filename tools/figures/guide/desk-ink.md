# Desk ink

For notes, flashcards and topic covers. Things on a student's desk, drawn in navy ink, with flat colour printed a few units off its outline and labels on torn tape. It should feel like a very neat student's notebook: friendly and exact, never childish.

See `pictures/examples-desk-*.png`.

## Colour

Only these names work. Neutrals say what a thing is made of. The three meaning colours say what a quantity is.

| Name | Use it for |
| --- | --- |
| `ink` | Every outline, every word |
| `soft` | Guides and other quiet lines. Never words |
| `sky`, `teal` | Ordinary objects: light, then metal and dark |
| `yellow` | Wood, paper, the one object to notice, "?" and answers on cards |
| `green`, `greenTint` | Living things; the ground of a cell |
| `paper`, `page` | White things; a white tag over shading |
| `grid`, `desk` | Graph squares; the desk top |
| `cyan`, `cyanTint`, `cyanText` | Meaning colour 1. The tint is also water and glass |
| `indigo`, `indigoTint`, `indigoMid`, `indigoText` | Meaning colour 2 |
| `coral`, `coralTint`, `coralText` | Meaning colour 3 |

A meaning colour works as a set: the full colour for lines, `Tint` for tags and fills, `Text` for letters and symbols.

**Pick meanings from this table, so that every figure in a subject agrees.** If yours isn't here: cyan is the main thing, or what flows; indigo is a distance, an amount, or what it is compared with; coral is the cause, the change, or where to look.

| Subject | Cyan | Indigo | Coral |
| --- | --- | --- | --- |
| Motion | velocity | displacement, distance | acceleration |
| Forces | | | every force |
| Waves | the wave | wavelength, path difference | amplitude |
| Light | the rays | | |
| Circuits | current | | potential difference |
| Energy changes | route with a catalyst | enthalpy change | activation energy |
| Bonding | shared electrons | | |
| Reaction mechanisms | | | electron pairs moving |
| Acids and bases | alkali | | acid |
| Enzymes and rates | rate, or the cooler one | molecules that can react | denaturing, or the hotter one |
| Cells and transport | water moving | | other particles moving |
| Graphs in maths | the curve | an area, a second curve | the tangent, the change |
| Economics | demand, or what can be made | supply | the shift, or the change |
| Computing | data moving | | the item being looked at |

A figure rarely needs all three. One or two is better. If nothing carries a meaning, use neutrals only and leave `colours` out.

## Line

You don't set line widths, but know what they mean:

| Line | How you get it |
| --- | --- |
| Heavy coloured, the thing to look at | `plot().curve`, `plot().line`, `arrow()` |
| Ordinary navy outline | `shape()`, `blob()`, every part |
| Thin navy, details inside an object | `stroke(pts, { w: 2 })` |
| Dashed soft, "level with" and "straight down from" | `guide()` |
| Dotted navy, a path something takes | `stroke(pts, { w: 2.6, dash: "2 10" })` |

The wobble is added for you, and it is the same each time you build. Don't add your own.

## Words

- `tag()` for a name or a statement, `name()` for a tag with a pointer, `text()` for axis names, values and short notes.
- The answer on a card is on yellow tape, whatever it names. So is one thing you want noticed.
- Match every other tag's colour to its thing: `{ c: "cyanTint" }` for velocity, `{ c: "green" }` for a chloroplast. Use `sky`, the default, when there is nothing to match.
- Over shading or any filled area, use a `paper` tag. A tag the same colour as what is behind it can't be seen.
- Bold is for tags, axis names and symbols. Notes are regular.
- Lower case, no full stops: `greatest height`, not `Greatest Height.`

## Layout

- Notes: 640 wide, 260 to 660 high. Most are 340 to 440. The caption goes on the page, not in the picture.
- The main drawing fills the width. Leave about 20 units at the edges.
- Several names for one drawing go in a column on one side, in the same order as their things from top to bottom. Then no pointers cross. Copy `plant-cell`.
- A pointer is short and ends **on** its thing, not beside it.
- Repeat a layout for repeated things: four stages are four equal cells, not four compositions.

## Flashcards

- At most 6 labels, words at size 25 or more, 640 × 280 to 480.
- The front asks with a yellow `?` tag where the answer goes. The back is the same drawing with the answer in the same place. Copy `card-area-front` and `card-area-back`, or the `card-synapse` pair for a longer answer.
- List the answer in the front's `answer` field.

## Covers

- 1200 × 420. Title at the left in two lines at size 74, bold. Subject and code on a paper tag below it.
- One scene at the right, standing on the desk line, that shows the topic's idea happening. Three to five objects. At least one plain desk object (books, pencils, a ruler) ties the covers together.
- Background: one tint filling the canvas, faint squares, the desk top below y = 344.
- Copy `cover-equations-of-motion`, `cover-chemical-bonding` or `cover-cell-structure`. Something too small to see goes under a magnifying glass, as in the last one.

## Not in this style

Gradients, shadows, glows, 3D, emoji, stock icons, faces on objects, stickers, words in capitals, more than three meaning colours, colour as decoration, wobble thick enough to change a reading.
