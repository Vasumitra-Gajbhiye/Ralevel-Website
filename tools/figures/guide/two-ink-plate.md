# Two-ink plate

For practice questions. It looks like a figure engraved for a good old textbook: fine black lines, shading made of ruled lines, book type, and one second ink, cyan. It should feel like the exam paper, only clearer.

See `pictures/examples-plate-*.png`.

## The one rule about cyan

**Cyan marks the one thing the question is about, and nothing else.** Write it in `focus`.

| The question asks | Cyan goes on |
| --- | --- |
| Find a length, angle, force or value | That arrow, dimension or symbol: `*d*`, `*W*`, `*r*` |
| Find an area or a probability | The shaded region |
| Read an instrument | The liquid or pointer being read |
| Name a part or a group | A mark round it, or its letter |
| Which of these four? | Nothing. `focus: "nothing"`, and all four drawn alike |
| Name parts A to E | Nothing |
| Describe or explain a set-up | Nothing, or the one object the question names |
| Compare two things | Nothing, or the thing being compared if it can be drawn |
| Explain how a reading changes | The meter that gives the reading |
| Something that can't be drawn: a mass change, a reason, a time | The object it belongs to, or nothing |

Cyan shows **where** to look, never **what** the answer is. Don't colour the correct option, the correct point or the correct direction.

Water and other liquids may use the pale `wash`. That doesn't count as cyan.

## Colour

| Name | Use it for |
| --- | --- |
| `ink` | Everything |
| `soft` | Guides, "not to scale" |
| `hair` | Graph squares |
| `page` | White surfaces, and the space behind words |
| `cyan`, `cyanText` | The focus: lines, then letters |
| `cyanTint`, `wash` | The focus filled in; liquids |

There is no third colour and no solid grey. Show dark, metal and depth with ruled lines: `rod()`, `block()`, `ball()` and `hatch()` do it for you. Don't rule lines over an object that has words in it, such as a glass block; fill it with `wash`.

## Line

| Line | How you get it |
| --- | --- |
| The data, or the object asked about | `plot().curve`, `plot().line`, `arrow()` |
| Ordinary outline | `shape()`, `blob()`, every part |
| Dashed soft guide | `guide()` |
| A path | `stroke(pts, { w: 2.2, dash: "7 6" })` |

Lines are exact. There is no wobble and no colour off its outline.

## Words

- `text()` and `name()`. Pointers are straight and thin and end in a dot. There is no tape: here `tag()` gives plain words on a small white patch, for words that have to sit on shading.
- Quantities are italic, units are upright: `*v* / m s^−1`, `12 m s^−1`.
- Name axes the way the exam does: quantity, slash, unit.
- Parts to be named get capital letters A, B, C, in order from top to bottom.
- Objects are named as on an exam paper: `light gate`, `clamp`, `card`.
- Write `not to scale` when it isn't.

## Fair to the student

- Put on the figure every value the student has to read from it, and list what they must work out in `answer`.
- A figure drawn to scale must agree with the working. In `q-projectile-cliff` the ball lands where the answer says it does, but no number shows it.
- If measuring the picture would give the answer when the question wants working, don't draw that part to scale, and write `not to scale`. Copy `q-braking-car`, where the braking time is squeezed.
- `desc` gives a blind student the same information, no more. Describe a scale reading by its marks ("halfway between the sixth and seventh small marks"), not by its value.
- Options A to D share one size, one line weight and one set of axes. Copy `q-graph-options`.

## Not in this style

Tape, wobble, handwriting, indigo, coral, yellow, green, large solid black areas, decoration of any kind.
