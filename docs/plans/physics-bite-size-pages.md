# Bite-size pages

A student who opened 2.1 met one very long page. Now each part of a lesson is a short page of its own, and finishing one gives a green tick in the sidebar.

## What the owner decided

| Question | Answer |
| --- | --- |
| How small is a page? | One page for each part: 14 for 2.1. The five sections are the headings in the sidebar |
| What gives a tick? | Pressing "Done, next" at the end of a page. It can be undone. Questions stay optional |
| Which topics? | 2.1 now. Older notes in every subject stay one page each, with the same sidebar and one tick for the topic |
| Where does it go? | A draft pull request on top of the student experience one (#76) |

## How it works

- **Addresses.** The topic's own address is now a list of its pages with one Start or Continue button. A page is `<topic>/<part>`, such as `/kinematics/equations-of-motion/area-and-direction`. 
- **Quick revision and practice** are pages of their own, opened by buttons under the title instead of tabs. Quick revision keeps the whole topic on one page.
- **Pages come from the lesson.** A `goal` block starts a part, and its ID is the page's address. A section with no parts is one page. Staff can't publish a part whose ID clashes with another section, block or address.
- **Old links still work.** A link to an explanation, such as `equations-of-motion#area-with-signs`, goes on to the page that holds it. Saved links, search and "Read the explanation" lead straight there.
- **Ticks.** They are kept on the device (`ralevel.pagesDone`) and, for an account, in `LessonState.pages`. The field is new and optional, so there is no migration. The last page ticks the topic. Unticking a page unticks the topic.
- **Pressing early.** "Done, next" can be pressed before the page has finished loading, or before it is known who is signed in. The tick then travels in the address (`#done=2.1/area-and-direction`) and the next page keeps it.
- **A topic marked read before this** keeps its tick, but its pages start unticked.

## Not tested

- The 489 tests that need a database, including the new one for page ticks. They need separate permission.
- A signed-in account in the browser, a real phone, a screen reader, Safari and Firefox.
- Whether students like it better. Only students can show that.

## For the teacher

"What the gradient tells you" says "the same line", but the graph it means is now two pages earlier. The words were left alone, because lesson text changes only with a teacher.
