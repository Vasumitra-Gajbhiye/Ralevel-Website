# Physics 9702 • Page specifications

Read alongside the [phase plan](physics-9702.md) and [quality guide](physics-9702-quality.md). These are product decisions for the pilot. The layouts describe hierarchy. Reuse the site’s components, tokens and actual URLs.

## Start with three student situations

| Student | Entry | A successful visit |
|---|---|---|
| “My teacher moved too fast.” | Search for velocity–time graphs | I can change a graph, see the effect and explain why the area can be negative. |
| “I have ten minutes before class.” | Dashboard or a saved topic | I can skim a short summary, answer a few questions and stop without losing my place. |
| “I keep losing marks on this.” | Results or mistake notebook | I can see my error, practise a different version and check again tomorrow. |

**Design language** — Keep the existing typography, white reading surfaces, slate text, cyan accents and high-contrast blue actions. Use the original illustration on Home only. Inside study pages, give the most space to equations, original diagrams and the student’s work. Avoid ornamental cards around every paragraph, repeated navigation, fake counts, streak pressure and decorative animation.

- Desktop uses the existing study wrapper. On reading pages allow a 230–260px syllabus rail and a 65–75 character text column. Give diagrams the width they need. Leave quiet space beside the text.
- Mobile uses one column. Replace the syllabus rail with a labelled sheet. Keep the primary action reachable without covering a diagram, answer, keyboard or footer. Close sheets with Escape and restore focus. Respect safe areas, browser back and reduced motion.
- Use 16–18px body text, generous line spacing and tabular numerals for results. Touch targets should be at least 44px high where practical. Never use colour alone for correctness. Make graphs, formulae, keyboard focus and status announcements accessible.
- No pop-up before the first useful action. Allow reading, quick checks and one complete practice session as a guest. Offer sign-in when saving across devices would help.
- For each page implement loading, empty, partly available, offline/error and returning states as applicable. Preserve inputs on retry. Never turn a failed data request into a score of zero.

## 1. Home and search

**Job** — Find the right material quickly.

Keep the current cyan desk hero and search. Put Revision notes first in the shortcuts. Retain Past papers, Flashcards and Dashboard. Replace the separate Learn link with Revision notes. Keep all secondary links, including Scholarships and profile settings, in More.

- With no query, show recent work and pinned Physics where available. With a query, rank exact syllabus references and named sections above general resources. Show the board, level, code and content type beneath the title.
- “9702 2.1”, “equations of motion” and “velocity time graph” should find the correct lesson. “9702 past papers” should still find papers. “Physics questions” should open scoped practice once available.
- Keyboard arrows, Enter, pointer and touch must behave consistently. Only route to a published target. Distinguish similar editions in the result when both are available.
- A returning student gets one resume link with the actual section title. Never place an entire second dashboard on Home.

## 2. Revision notes directory and course selection

**Entry** — `/notes`. The old `/learn` index can redirect here once course discovery is equivalent. Never redirect the entire nested tree.

1. Show **Your courses** when known, followed by search and the available subject directory. Default using explicit profile choices and remembered exam year. Let a student change these without editing their profile.
2. Selecting Physics lands on the matched course when unambiguous. Otherwise offer Cambridge 9702, AS or full A Level, and exam year. Ask only for missing information. Make the selected version visible throughout.
3. With partial coverage show the actual available topics. Separate curated community resources. Where no verified course exists, link to the subject library and avoid an empty course shell.
4. Preserve board and level browsing for shared links. Redirect obsolete filters only when there is an equivalent selection. Preserve search and scroll on Back.

## 3. Physics course and chapter

**Existing AS path** — `/learn/cambridge/as-level/physics/9702`. Generate paths through the project helpers.

```text
Physics 9702                         Cambridge · AS · 2027 ▾
Continue   2.1 Equations of motion          [Resume notes]

Syllabus                        All   In progress   Review
01  Physical quantities and units                        ›
02  Kinematics                                           ⌄
    2.1  Equations of motion               Needs practice
03  Dynamics                                             ›
...
Practical skills
```

- Prioritise one action. Start at the first available lesson for a new student. Resume the last section on return. Show the relevant count only when meaningful, such as “3 of 8 available lessons read”. Put the total published coverage in a separate line.
- Use a numbered list with expandable chapters. Preserve official order. Put AS content first in a full A Level course and label additional material. Make practical skills visible. Avoid guessed percentages or level labels.
- A chapter URL opens an overview with its short purpose, ordered topic list, prerequisites where genuinely useful and chapter practice if enough reviewed questions exist. For a single-topic chapter make the lesson the primary action on the course list. Preserve the chapter link for bookmarks.
- Selecting a topic opens the lesson. A contextual overflow menu can offer Quick revision, Practice or Flashcards when available. Do not put five buttons on every row.
- Put the Physics glossary, relevant papers, official syllabus and community materials after the syllabus. Use the existing glossary where reviewed. Keep `/resources/physics` a distinct library with a link back to the course.

## 4. Topic reader

**First URL** — `/learn/cambridge/as-level/physics/9702/kinematics/equations-of-motion`

```text
Physics 9702 / Kinematics / 2.1                         Save

Syllabus  ▾       Equations of motion
                  Notes    Quick revision    Practice
2 Kinematics
  2.1             Motion graphs
  • Quantities    Predict what happens to displacement
  • Graphs        when velocity goes below zero.
  • Equations
  • Free fall     [velocity–time diagram + values table]
  • Projectiles
                  [Try a question]     Show worked example
```

- Open with one question the student will be able to answer. Group nine objectives into a few useful sections. Expose formal references in expandable “Syllabus points” details. Avoid a wall of objectives before the first explanation.
- Each concept needs a plain explanation, a representation and a way to check understanding. Use a labelled diagram or table when it teaches something. Use an example with symbols, units, substitution and interpretation. Reveal steps on demand without making every sentence a click.
- Include the condition under which a formula applies. Explain the typical wrong turn near the decision that causes it. Keep a glossary definition available in context without leaving the reader.
- Anchor sections by stable ID, for example `#motion-graphs`. Highlight the current section in the rail. Sync the URL without adding a browser history entry for each scroll. Respect explicit anchors ahead of saved position. Account for the sticky header and streamed content.
- One end-of-topic row offers **Practise this topic** when possible, an explicit **Mark as read** toggle and a quieter next lesson link. Reading completion remains reversible. Scrolling to the bottom never implies proficiency.
- Offer **Report an issue** at section level. Capture lesson revision and anchor. Short categories include wrong explanation, confusing step, diagram and typo. Show receipt and allow cancellation. Avoid asking students to repeat page details.

### The signature interaction • A graph you can reason about

Use original SVG or a similarly accessible chart with time in seconds and velocity in metres per second. Start with a prediction. Reveal a shaded signed area and a slope triangle separately. Students can adjust endpoints with labelled inputs or arrow keys. Provide reset, data table and text equivalent. Disable invalid time intervals and label units on every value.

**Local acceptance fixture** — Over four seconds let velocity change linearly from +6 to −2 m/s. The slope is −2 m/s². Zero occurs after three seconds. The positive area is 9 m and the negative contribution is −1 m. Displacement is 8 m and distance is 10 m. If the student selects 10 m for displacement, point to the final second, show why direction matters, and ask them to change the final velocity to zero. The new displacement and distance are both 12 m. Test constant and entirely negative velocity too.

A learner who cannot see or manipulate the chart must be able to complete the same task from the values. Test the graph independently of the content renderer. No opaque AI-generated images for charts or equations.

## 5. Quick revision, saved sections and flashcards

- Quick revision is a compact view of the same lesson, e.g. `?view=quick#motion-graphs`. Show key relationships, conditions, units, one trap and a recall prompt per section. A link to **Explain this** returns to the exact full explanation. Preserve the section when switching views.
- Save a section with one tap. Show a filled bookmark and undo. List saved sections under Dashboard’s Physics subject when at least one exists. Store the section ID and revision so a renamed heading remains reachable. If removed, offer the parent lesson and explain why.
- Offer flashcards when a verified association exists. Distinguish a whole deck from an exact subset and label the action honestly. Pass students into the existing scheduler. Return to the originating section or results using a validated internal destination. Preserve review progress.
- If the topic has no mapped deck, omit the topic action. A clearly labelled **All Physics flashcards** link is fine in the course footer.
- Add private highlights and personal annotations only after stable anchors and saving work reliably. Require explicit private storage and a way to edit or remove them. Do not expose them to generation or analytics.

## 6. Practice setup, session and results

**Entry** — Proposed `/practice` under More, plus topic-scoped links. Preserve existing MCQ and theory URLs until their functionality is covered. During the pilot, non-Physics subjects keep their existing experience.

| Page | Behaviour |
|---|---|
| Setup | From a lesson, start a short set in one action. From the directory, choose a course and one or more topics. Show available count, question format and a default short length. Keep extra options collapsed. |
| Inline check | One question inside the lesson. “Check answer” commits it. Reveal a short reason, precise hint and worked solution. Keep reading position. Exclude this exact question from the next set when alternatives exist. |
| Session | One prompt with a compact position indicator, clear units, optional hint, accessible calculator where appropriate, flag, skip, check and exit. Keep work through a reload. Confirm abandonment if unsaved work would be lost. Empty responses never count as wrong. |
| Feedback | Explain the actual answer chosen. Highlight one relevant step and link to the exact section. “Try a similar question” uses a different version of the idea. If only the same prompt is available, label it “Repeat question”. |
| Results | Lead with first-attempt performance and one suggested task. Separate skipped, hinted, repeated and self-assessed work. Show the student answer, reasoning and worked solution on demand. Let students revisit the lesson, retry mistakes or finish. |
| Timed mode, later | Withhold explanations until submission. Support keyboard use, time adjustments where appropriate and explicit submission confirmation. Use real paper conventions only when verified. Clearly distinguish an original timed set from an official exam. |

**Example results copy**

> You got 3 of 5 right on the first try. Both misses involved the area under a velocity–time graph. Review the final second of the graph, then try two new questions.

Only make this claim when both attempts carry that verified misconception tag. A partial set of three valid items should be offered as three. Do not pad a set, silently repeat or require students to reach an arbitrary minimum.

## 7. Mistake notebook and dashboard

- Add a **Review mistakes** link with the genuine pending count on Dashboard and the Physics course. Proposed destination `/practice/mistakes`. Group by skill and show due first. Offer a compact list of prior attempts with “My answer”, the missed step, linked explanation and “Try another”. Resolve a mistake using the rules in the quality guide. Keep the history accessible.
- Dashboard keeps its current greeting, profile access, goal, subject list and card progress. Add the next learning task inside **Up next**. Rank an explicitly resumed session first, then due cards, due follow-up practice, unfinished topic, saved material and next available lesson. Limit due cards to one primary suggestion per visit so practice cannot be starved. Let the student switch task.
- Show why a suggestion appears. For example, “You mixed up distance and displacement yesterday.” Avoid unsupported labels such as “weak at Physics”. Explain when a delayed check will be due.
- Show reading status and practice evidence within the subject detail. Keep the card-coverage label explicit. Respect the existing guest and account distinction. A signed-out student should see useful study options, no fabricated history and no forced setup.
- After the course is mature, offer a weekly plan based on self-entered study time and exam dates. Allow skip, swap, rest days and catch-up. Never infer an exact examination date from a broad sitting.

## 8. Past papers and practical skills

Keep the existing finder, year/board filters and working section anchors. Add a Physics course shortcut and, when data supports it, filters by component, session and variant. Keep valid official outbound links available when embedding is unavailable.

**Later paper workspace** — Show paper identity and source, open the permitted question paper, record answers privately, and reveal the corresponding mark scheme on request. Use split view on wide screens and switchable panes on phones. Support optional timer, pause, resume and self-marking by question part. Map a missed part to a reviewed objective or leave it unclassified. Never guess a match. If display rights or availability are uncertain, use official links and an independent score sheet.

**Practical skills** — Give students original data to plot, interpret and evaluate. Include table headings, precision, uncertainties, gradients, limitations and planning exercises. Offer a keyboard-accessible table and worked evaluation. Distinguish data practice from physical laboratory work.

## 9. Staff pages

| Page | What the reviewer can do |
|---|---|
| Coverage | Select edition, level and chapter. See each point and its full notes, quick summary, checks, questions and deck links. Filter by missing, outdated or reported content. Open the exact missing item. |
| Editor | See the source reference beside structured content and live maths preview. Edit a single section or question, compare against the published version and save an unpublished revision. |
| Review | Inspect a focused diff, student preview at phone width, independent solution, checker warnings and source evidence. Request a specific correction or approve that revision. |
| Runs | See the scoped batch, cost, retries, failures and reviewer backlog. Pause jobs, retry one failed item, or cancel remaining work. |
| Reports and history | Reproduce a reported error on the exact revision, hide a broken question, correct, review and republish. Restore a prior approved revision. Record decisions and attribution. |

All linked actions need real destinations. Remove unavailable controls from the student interface. Surface incomplete coverage to staff.
