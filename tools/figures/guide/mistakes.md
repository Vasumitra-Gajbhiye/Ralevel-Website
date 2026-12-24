# What goes wrong

`pictures/mistakes-desk.png` and `pictures/mistakes-plate.png` show six of these next to their fixes.

## What the checker says, and what to do

| Message starts with | Do this |
| --- | --- |
| `brief` | Fill in the field it names |
| `drawing` | The code stopped. The message names the call and the limit it broke |
| `labels` | Cut the labels the point doesn't need. Don't shrink them |
| `text size` | Use the default size. Make room by cutting or by a taller canvas |
| `words` | Shorten to 1 to 4 words (5 at most). The sentence is the caption |
| `units` | `m s^−1`, `mol dm^−3` |
| `numbers` | Add it to `numbers` with its source. If you have no source, take it off the figure |
| `answer` | Take the answer out of the label, title or description. Show a symbol or `?` |
| `colour` | Say what the colour means, or use a neutral. On Two-ink plate, set `focus` |
| `contrast` | Words in `ink`, or a lighter fill behind them |
| `overlap` | Two labels, or their tapes, touch. Move one by the amount given. Prefer moving away from the drawing |
| `collision` | A line runs through the words. Move the label to empty space and point with `name()` |
| `hidden` | A tag covers part of a line, a dot or an arrow. Move it away and point with `name()` |
| `covered` | Put the label later in the list |
| `edge` | Move it in, or make the canvas taller. x can't go past 640 |
| `frame` | Too much empty space. Enlarge the drawing or trim the canvas |
| `pointer` | Aim it at the thing. If two cross, swap the labels |
| `size` | Fewer dots, squares or words |

**Don't work round it.** Fading a label, shrinking it, drawing it as shapes or moving it off the picture passes the checker and fails the student.

## What only you can see

These have passed the checker in tests. Look for them each time.

| Slip | How to catch it |
| --- | --- |
| `desc` mentions something that isn't drawn | Read it one phrase at a time and point at each thing |
| Arrow lengths that contradict the physics, stretched "so they show" | Work the lengths out from one scale. Enlarge the scale, not one arrow |
| Forces that act on something else, or that don't exist | Ask of each: what pushes or pulls this object? |
| A curve with the right ends and the wrong shape | Use `curves`, or name the rule it follows and use that. Check which way it bends in each part |
| A cell drawn backwards, a voltmeter in series, a gap in a loop | Follow the wire with your finger from the long line |
| An atom with a missing or extra bond | Count them |
| Things floating above the bench or sinking into it | Use the same `base` for all of them |
| A label near two things | Move it, or use `name()` |
| A pointer that ends on the wrong one of two close lines | Aim it where the lines are far apart |
| `not to scale` on a drawing that is to scale | Change a length, or take the words off |
| Two objects that must look alike drawn differently, which hints at the answer | Draw both with one function |
| Everything the same size | The thing the point is about should be the largest or the heaviest |
| Correct but dull: a few thin lines in white space | Fill the width; use real objects, not boxes; compare with the examples |
| A tidy picture with no point | Say the point aloud. If the picture doesn't say it back, start again |
