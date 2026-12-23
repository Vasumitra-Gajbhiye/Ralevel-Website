# Can I learn why the last metre counts backwards?

**r/alevel · Cambridge AS Physics 9702 · 2.1 Equations of motion · 23 December 2026**

[Redesign with wireframes](../plans/physics-learning-experience-redesign.md) · [Implementation handoff](../plans/physics-student-experience-implementation.md) · [Ranked issues](#ranked-issues) · [Invitation decision](#invitation-decision)

## Decision in brief

**Keep this in internal rehearsal.** The best moment is already good enough to build the product around. I made a plausible mistake, could see exactly which metre I had counted the wrong way, then made the two quantities equal. The weak moment comes next. I had to decide which of several new concepts to pass over before finding out if I could do it myself.

**The lesson feels too big as an assignment.** It reads well paragraph by paragraph. In a fresh 390 × 844 view, the five sections take 25.6 screen heights, excluding the introduction and footer. Motion graphs alone takes 8.8. A learner looking for signed area has to pass an acceleration check, a different graph matching task and a written sketch before the corresponding robot question. Each belongs in 2.1. Their order asks the learner to keep their own goal alive across four changes of task.

My recommendation is to keep the continuous notes, reorganise them around short teach–try–explain sequences and make the current sequence visible. Start with one graph and one existing transfer question. Retain Quick for lookup. A third mode and a compulsory stepper would add friction before we know whether students need either.

**What would change the decision?** Independent teacher review against the served versions, privacy and participant arrangements, removal and internal rehearsals, and a working phone journey come first. Fix the misleading graph state, closed guest destinations and failed solution promise. Then test the minimum improved path. Avoid making the whole proposal a condition of learning from people.

## Unprimed walk

I verified the worktree and instructions, then went to Home before opening implementation files, past reviews or specifications. I recorded these observations and frames before comparing them with the plans. The reactions below are one evaluator’s reconstruction through the requested anxious student persona. They are hypotheses. The browser actions and values are observations. There were no participants or timed human trials.

1. **First five seconds.** [Home](student-ux/01-home.png) reads as a credible free revision library. The navy desk, cyan “today?” and white search box dominate. My eye went to the field, then to Physics and its exam years. I ignored four cards duplicating the top navigation. I didn’t know I could practise or receive a correction here.
2. **My words first.** I typed [displacement](student-ux/02-search.png). The highlighted Describing motion and second result Motion graphs have the same subtitle. I hesitated, then chose the latter because the teacher had drawn a graph. No intermediate board picker. [The landing](student-ux/03-entry.png) looked composed. I knew which section I was in. A three-row rules table made me wonder which row I needed. The prediction was visible at desktop height, the time labels were below the fold.
3. **First meaningful win.** I scrolled, picked 10 m and pressed Check. The words connect the hatched region directly to the final second. I now have a reason to subtract, although I still have to reconstruct the bases and heights to get 9 and 1. This took one search selection, one answer and Check after typing, not a measured time-to-learn.
4. **The rupture.** I ignored presets, compare and the data table and followed the instruction to change the end velocity to zero. The first change lengthened the description. A rapid second click at the same point missed. [At −1](student-ux/05-zero.png) my graph said 10 while the verdict still rejected 10. [At zero](student-ux/05b-zero.png) it explained 12 correctly but still said 8 above. I could infer which referred to the first attempt. A tired beginner may not.
5. **The exit.** I wanted another go at *this calculation*. I got [a reversing car and positions](student-ux/06-after.png), a shape table, [a collapsed acceleration question](student-ux/07-still.png) and more diagrams. This is where I would consider a video. The app was still teaching. I no longer knew what counted as finishing my question.

![After choosing 10 m, the graph distinguishes the 9 m forward contribution and the final backwards metre.](student-ux/04-prediction.png)

**Frame notes.** Left, the hatch, negative label and crossing work together even without colour. Right, the response names the student's wrong quantity. Below, a second explanation, three results, three control groups and presets all appear at once. After changing the inputs, the top right verdict needs a clear time reference.

![After selecting Always backwards and ending at zero, the old 8 m explanation remains beside a negative 4 m displacement.](student-ux/17-negative.png)

**Reproduction.** Answer 8, compare or explore, choose Always backwards, then increase the end velocity to 0. The live gradient is +0.5 m s⁻², displacement −4 m, distance 4 m. “Change the end velocity to 0” remains on screen at 0. The code compares the *entire* tuple to (+6, 0, 4). The arithmetic is sound. The instruction has lost its conditions.

## Evidence and scope

- Audited the running [local site](http://localhost:3217/) on `fix/physics-7-5-audit-remediation` at `0fe5097f8f65e9f13d537e68a98326141e743dce`. Listener working directory ended in `t3-aba8cf95-ebd161c0da13497d/apps/website`. The documentation branch starts there. No application edits, restarts, database preparation, approvals or generation.
- Fresh non-persistent Playwright Chromium contexts, desktop and touch emulation. Restricted browser traffic to localhost. This isolates personal work but can change hydration, fonts or timing. Initial Home-only profile appropriately showed earlier work on subsequent check. A separate [clean browser](student-ux/08-clean.png) showed **This browser is ready** before the formal journeys. The page indicated guest-only, disposable data, reporting off, local storage and normal clock. This is a browser check. I did not certify the network or run the student gate.
- The A profile carried the embedded checks, save and read mark. A separate, initially empty profile carried the five-question set, interruption, extra and delayed review. Additional fresh profiles isolated alternate answers and mobile journeys. No prior personal data was reset. Screenshots show the local development issue badge in some frames. It can cover content, especially at 320. Treat it as a rehearsal confound, exclude it from product scoring and check the actual supervised setup.
- In the tables, **observed** means rendered or performed, **code** indicates implementation evidence and **risk** is an inference about students. The local content is a draft. Calculations below are independent spot checks, never academic approval.

## Journeys and visual review

### A · Find, understand, save, return

[Direct motion graphs search](student-ux/09-motion.png) → [section](student-ux/03-entry.png) → [correct prediction](student-ux/14-correct.png) → [gradient](student-ux/15-gradient.png) → [comparison](student-ux/16-compare.png). I used buttons and slider arrow keys, changed the sign, froze A and varied B. The table preserved both results. I opened the value tables in the questions. A learner can calculate without manipulating a line. A blanket graph rebuild would put this at risk.

| Query or alternative path | What I found | Design judgement |
|---|---|---|
| `motion graphs`, `velocity time graph`, `9702 velocity time graph`, `motion graph displacement` | Motion graphs. Keyboard Down, Up and Enter on the last code-prefixed query reached `#motion-graphs`. | Exact intent works unusually well. Preserve the narrow result list. |
| `9702 2.1` and `equations of motion` | Lesson first. Named sections follow. The second also showed a practice result. | Good for students with syllabus vocabulary. |
| `9702 past papers` and `Physics questions` | Physics past papers and the scoped 2.1 practice result respectively. | Checked results, not every paper or filter. |
| [`changing direction`](student-ux/74-no.png) | No matches. Generic topic/code example. | Precisely the learner who lacks the term “displacement” may get no help. Add reviewed intent aliases and one discriminating line. |
| [Notes](student-ux/64-notes.png) → [course](student-ux/59-course.png) | Clear official route above community material. Home AS Level → Start lesson also worked. One interactive unit, one older topic, 32 syllabus topics. | Honest scope and strong blue action. Unavailable chapters occupy space but sit below the route. Keep them secondary. “View all 2” adds little in this fixture. |
| [Course on phone](student-ux/60-course.png) → [lesson](student-ux/61-start.png) → [chapter via breadcrumb](student-ux/63-chapter.png) | Single topic goes directly to lesson. Chapter has five deep links, [Resume notes](student-ux/62-chapter390.png) after opening and a quieter practice link. | Good economy. Chapter and lesson repeat the reversing-car question. Make the chapter a task index and the lesson answer the question explicitly. |

I answered **all eleven** checks, ten correct and one deliberate miss. The prediction is separate. The walk, worked steps, hint, response links and delayed promise were available without an account. [Saving](student-ux/10-saved.png) filled the icon, updated the rail and gave a browser-specific toast with Open. I used Saved sections → [Dashboard](student-ux/22-dashboard.png) → [Motion graphs](student-ux/23-return.png). Read returned as [Read with a tick](student-ux/21-read.png). Dashboard distinguished 1/1 lesson marked read from 11 answered and 10 right first time. A previously correct inline check showed “You got this right” and Show feedback on return. The free graph prediction starts again. There is no equivalent five-section summary.

### B · Ten-minute revision

[Quick graphs](student-ux/24-quick.png) boils the material down to eight bullets, a trap and a recall prompt. I revealed the symmetric +4 to −4 example. Positive and negative areas of 4 m cancel, distance 8 m. Quick had **zero figure elements** and no instructional diagrams visible. Remembering which region to subtract would benefit from one thumbnail. [Quick equations](student-ux/25-qeq.png) gives all four and which variable is absent. The condition follows the derivation advice. I returned via Explain this to [the correct full section](student-ux/26-notes.png). Full notes contain the equation chooser and the important diagrams.

At 390, opening Sections and choosing Equations focused its heading. Quick retained `#equations`. The [four equations fit](student-ux/67-quick390.png). Revealing the 20 s train calculation gave 100 m. Practice led to [setup](student-ux/30-setup.png), with five across 2.1 by default. More options → [Motion graphs and 3](student-ux/68-options.png) → Start. I got [23 m for the cable car](student-ux/70-cable.png), 3 s for maximum separation and +2 m s⁻² for the boat. A reload on Q2 kept my unsubmitted selection. [3/3](student-ux/71-short.png) offered another set. [Back to the lesson](student-ux/72-back.png) opened the very top with a continuation for Equations, the previous reading place, despite a whole set on graphs. This is efficient for lookup, weaker for a targeted round trip. I would budget one recall, one calculation and a stopping point. No observed ten-minute completion claim.

### C and G · Get it wrong, twice

[First question](student-ux/31-q1.png) had a segmented position bar and one problem. A blank submission requested a choice. I flagged the train, took negative acceleration to mean slowing down, and got [a precise correction](student-ux/32-train-sign.png). [Worked solution](student-ux/33-solution.png) shows signs and the velocity change. The explanation link landed on [the correct negative-acceleration paragraph](student-ux/34-read.png). The next large object is an unrelated swimmer check. The explicit Resume practice link was at viewport y ≈16,242 px from there, in the lesson footer. I used it to verify return to the flagged Q1 and its feedback. A student could use Back, but the visible Practice tab instead leads to setup.

Try a similar question produced a [different trolley prompt](student-ux/35-similar.png), explicitly Extra. I requested a hint and chose two negative signs. [Second miss](student-ux/36-twice.png) explained why rightwards acceleration is required. Good diagnosis, calm colour and no mock encouragement. The hint is itself a question. If I still cannot visualise directions there is no smaller action offered before trying again. The worked steps are reachable. A compact arrow comparison and a one-choice self-check would give me a way back. Preserve the decision to move on.

On Q2 I deliberately gave 9 m for *distance* from areas +12 and −3. The correction distinguished displacement from the total of 15 m. The calculator opened inline and had a close control. On another phone run, I submitted three misses. [0/3](student-ux/78-zero.png) led with the score. The advice says to read an example while the largest button starts practice. Four routes compete before the next-day panel. When I chose **See the worked solution first**, [the row](student-ux/75-row.png) opened at y=96 and received focus, but the inner Worked solution disclosure at y=756 remained closed. [One further tap](student-ux/77-open.png) produced the actual steps. This distinguishes a successful scroll fix from success at the learner’s task.

#### Independent calculation checks

I selected the named focus and the longest available set in separate fresh guest contexts, skipping earlier questions as needed. The six or eight available questions were shown without padding. I selected units in the actual controls. Evidence here concerns these answers, not all possible spellings or tolerances.

| Probe | Independent reasoning | Rendered behaviour and judgement |
|---|---|---|
| Cyclist, [5 m/s](student-ux/c5.png) | East positive. (600 − 200) m / 80 s = +5 m/s east. | Right, explicitly showed signed displacement. First I entered abc, got editable guidance, replaced with 5 and reloaded. Both value and unit survived. |
| Same cyclist, [10 m/s](student-ux/c10.png) | (600 + 200) / 80 = 10 is average speed. | Not quite. Identified speed, explained the westward leg and supplied +5.0 m/s. Strong. |
| Train, [900 m](student-ux/t900.png) | 108 / 3.6 = 30 m/s. Uniform change from rest makes mean velocity 15 m/s. 15 × 60 = 900 m. | Right. Explains the mean. Show the conversion in feedback for learners who guessed. |
| [0.90 km](student-ux/tkm.png) | 0.90 × 1000 = 900 m. | Right, solution expressed in m. A short equality would remove doubt about the accepted unit. |
| [900 m/s](student-ux/tbad.png) | Same numeral, dimensions of velocity instead of distance. | Not quite. Credits the number, explains unit, gives metres, schedules review. Distinct from malformed input. |

One caveat for the teacher. The train-sign stem gives velocity and acceleration **at one moment**. Its direction and instantaneous change of speed follow. The subsequent −12.5 and −13 after successive seconds assume acceleration stays fixed. Make that conditional, or compare the signs without extrapolating. See EDU-02. No incorrect mark established by these probes.

### D · Leave halfway through, return and finish

I answered two of five plus the extra, selected A on the [aircraft question](student-ux/38-half.png) without submitting and left for Home. [Home](student-ux/39-home.png) showed recent reading, not the interrupted set. [After refresh](student-ux/39b-refresh.png) there was still no set action. [Dashboard](student-ux/40-half.png) offered **Finish your practice set**, 2 of 5, Resume. The unsubmitted choice was still selected. I changed it to D, using average velocity 35 m/s to get 40 s, used a hint on the gradient of 4.85 to give g = 9.70 m s⁻², then correctly chose vertical velocity at the javelin’s apex.

[Results](student-ux/42-results.png) separated 3/5 first attempts, one hinted, one extra wrong and one flagged. The extra hint did not inflate the main count. [Dashboard after completion](student-ux/47-dash.png) showed five answered and two ideas to review. It offered reading in Motion in two directions. I had visited a paragraph in Describing motion, then scrolled to the footer to resume. The last visible section is a poor proxy for what I wanted to study. No lost answers demonstrated.

**Saved place on mobile.** [Save pop-up](student-ux/66-saved390.png) is explicit about the browser. At 390 × 844 a direct `/dashboard#saved` load left the target at y=967 after it rendered. I scrolled, tapped the saved item and [returned correctly](student-ux/82-restored.png). To check the actual UI route, I saved Equations too and tapped Open in the toast. [The destination](student-ux/83-toast.png) was at scrollY 73, while the [saved list](student-ux/84-target.png) started at viewport y=917 even after settling. The bookmark exists. A student has to find it again.

### E · Come back tomorrow

1. In the empty guest context the [empty notebook](student-ux/27-empty.png) explained the rule and offered Start practising. After misses, [the same-day notebook](student-ux/45-mistakes.png) put two ideas under Tomorrow despite three wrong attempts. Good grouping. “Nothing to check today” is accurate but it can sound like a dead end. Show the prior example as an optional way to stop on understanding.
2. Only in the isolated local rehearsal profile I visited the supplied `/api/practice/clock?days=1`. [Home](student-ux/48-next.png) showed Review the sign of an acceleration plus one more idea, one question each. On [Dashboard](student-ux/49-dash.png), Continue reading stayed primary and the review appeared as “Also ready today”. Both destinations were available. The displayed priority varied with loading. `Dashboard.tsx` waits up to 2.5 s and `UpNext.tsx` retains the displayed action. That is a plausible mechanism, not a measured production race. Avoid moving a target under a finger.
3. [Review mistakes](student-ux/50-due.png) gave a better reason, yesterday’s misconception, two due ideas and a choice of one or both. The expanded [history](student-ux/51-nb.png) held both the train and trolley answers. I chose Check 2 ideas. At 390 the [cart](student-ux/52-dueq.png) went +2,+1,0,−1,−2 at one-second intervals, so I selected constant −1 m s⁻² without a hint. [The shuttle](student-ux/54-transfer.png) has +8 m then +4 m then −4 m by 6 s. At −4 m/s it covers the remaining 8 m back to its start by 8 s. I used the hint and [answered correctly](student-ux/55-hinted.png).
4. [2/2 with a hint](student-ux/56-done.png) showed one idea cleared and one new question tomorrow. [The notebook](student-ux/57-after.png) agreed. The distinction is educationally strong. It deserves an explanation next to the hinted answer, especially beside “Everything here was right”. I clicked **Back to today** and [verified](student-ux/58-reset.png) “The test clock is not moved” and absence of the reset control. Earlier-work warning now expected. This is simulated scheduling, no evidence of long-term retention.

### F · Screen, input and access

| CSS viewport | Evidence | What was usable and what cost effort |
|---|---|---|
| 320 × 640 | [Search](student-ux/find-320.png) · [entry](student-ux/entry-320.png) · [slider](student-ux/slide-320.png) · [equations](student-ux/formula-320.png) | Single-column, 16 px gutters. Heading and table fill entry. End slider 150 × 44. At this height chart scrolled off while changing values. Long-name line crowds the bar. Numeric entry and units worked. |
| 390 × 844 | [Entry](student-ux/entry-390.png) · [prediction](student-ux/graph-390.png) · [after miss](student-ux/miss-390.png) · [slider](student-ux/slide-390.png) · [sheet](student-ux/sheet-390.png) | Prediction fits when aligned. 220 × 44 end slider. Sticky chart makes the effect apparent, but the instruction, controls and result table require successive scrolls. Chart top competes with current-section text. |
| 768 × 1024 | [Entry](student-ux/entry-768.png) · [controls](student-ux/slide-768.png) | Sheet keeps a humane measure. Big graph above controls. Keyboard focus on end slider leaves plot out of sight. A tablet-width transition worth testing. |
| 1024 × 768 | [Entry](student-ux/entry-1024.png) · [controls](student-ux/slide-1024.png) | Rail starts here. Chart and explanation stack in remaining width, unlike 1440. Even more vertical scrolling than a portrait tablet. |
| 1440 × 900 | [Entry](student-ux/03-entry.png) · [working](student-ux/04-prediction.png) | 240 px rail, 56 px gap, 672 px prose, 840 px for explorer. Prediction and plot balance. Controls fit once aligned. The highlighted rail says where, never how far. |

I repeated Home → motion graphs → predict → change end to 0 at the four narrower widths, checked formula, experimental and projectile regions, and tested Escape on the 320, 390 and 768 sheets. Focus returned to Sections. A sheet selection focused the requested heading. No document-width overflow in these measured states. [320 apparatus task](student-ux/experiment-320.png) and [projectile table](student-ux/projectile-320.png) need vertical reading, not sideways panning. At 320 the tiny comparison table headers and KaTeX superscripts need real eye and zoom checks. Reflow alone cannot show legibility.

Axe spot checks on main content reported no violations in the tested 1440 lesson and 390 results states. One 320 target-size report on the partly occluded Free fall report control disappeared when I brought it into view. I would not count it as a permanent target failure. The sheet focus, text equivalents and non-drag route are strong. Verify sticky occlusion during Tab and Shift+Tab with a reader and a software keyboard. The red development badge is separate. Perceived speed varied. Local route compilation, delayed personalisation, “Checking…” and “Finding one…” were visible. The save and slider states felt immediate. No production latency figures are inferred.

### Beyond 2.1

[All Physics flashcards](student-ux/65-cards.png) from the course offered Back to your notes with the course as target and one unrelated Waves deck of three cards. The first course-link attempt timed out. A repeat reached the library. No false 2.1 association was implied. The generic deck link at the lesson end is a distraction in this fixture. Keep it on the course and in the library. I didn’t change ratings or schedules. The [mobile menu](student-ux/80-menu.png) has eleven choices including Sign up pointing to `/sign-up`. [Dashboard](student-ux/40-half.png) also asks to sign in to save future work and repeats it under Flashcards. Following the first returned [a plain local 403](student-ux/29-sign.png). The guest restriction worked. The invitation undermines confidence that work will persist.

## How large is the lesson?

**Method.** I measured the rendered `article section[id]` boxes after hydration with examples, mid-section checks and solutions initially closed, before answering. Cross-checked widths with separate visits. Word estimates use visible text including captions, headings, table cells, prompt, option and control labels. Ignore closed content, SVG internals, screen-reader duplicates and KaTeX MathML, count a rendered maths group approximately as one token and exclude punctuation-only tokens. A few joined labels and symbol groups make these approximate. Screenfuls = section height ÷ entire viewport height. Sticky chrome, browser controls and overlapping scrolls make these *lower bounds* on effort. Reading time at 150–200 tokens/min is a planning assumption only. Calculating, diagram reading, writing and opening disclosures are additional.

| Section | Words | Passive min | 320 × 640 | 390 × 844 | 768 × 1024 | 1024 × 768 | 1440 × 900 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Describing motion | 344 | 1.7–2.3 | 5.12 | 3.61 | 2.43 | 3.31 | 2.77 |
| Motion graphs | 847 | 4.2–5.6 | 12.34 | 8.77 | 6.20 | 8.27 | 6.74 |
| Uniform acceleration | 345 | 1.7–2.3 | 5.70 | 3.97 | 2.80 | 3.77 | 3.19 |
| Free fall and measuring g | 573 | 2.9–3.8 | 7.35 | 5.08 | 3.31 | 4.42 | 3.77 |
| Two directions | 388 | 1.9–2.6 | 5.77 | 4.15 | 2.83 | 3.77 | 3.22 |
| **Sections only** | **2,497** | **12.5–16.6** | **36.3** | **25.6** | **17.6** | **23.5** | **19.7** |
| Whole page height, px | | | 24,801 | 23,055 | 19,131 | 19,094 | 18,735 |

At desktop I recorded **35,738 px** after answering, opening examples, paper steps, selected data tables and feedback. That is one active state, not a maximum. Quick measured 4,462 px at desktop and 6,103 at 390 in the return profiles. At 390, subtracting roughly 155 px for header, tabs and section label leaves 689 px. Motion graphs then requires about **10.7 usable screens**. At 320 it is about 16.3. Real swipes vary.

| Section | Height px D / M | Longest single teaching block, approx words | Worked examples | Thinking tasks | First non-save affordance px D / M | First task control px D / M | Controls / action groups |
|---|---:|---|---:|---|---:|---:|---:|
| Describing | 2492 / 3047 | 101, rates, quantities table and sign convention | 1 | 1 check | 104 / 104 | 1627 / 2033 | 14 / 11 |
| Graphs | 6070 / 7405 | 203, direction vs position plus two tables | 1 | 4 checks + prediction + exploration + sketch | 104 / 133 | 586 / 1047 | 23 / 17 |
| Equations | 2870 / 3354 | 43, choosing table. Derivation task itself 99 | 1 | 2 checks + derivation | 104 / 151 | 1009 / 1213 | 13 / 10 |
| Free fall | 3392 / 4287 | 101, acceleration at the top | 2 | 2 checks + write method | 104 / 104 | 448 / 613 | 14 / 11 |
| Two directions | 2894 / 3500 | 71, launch components and apex | 2 | 2 checks | 1146 / 1338 | 1146 / 1338 | 14 / 12 |

D = 1440, M = 390. Offsets from section top, heading starts ≈40 px down. First affordance often a glossary term. Task control means first Show solution or prediction choice, ignoring Show values. Passive stretches can be longer than a single authored block. Describing has about **217** explanatory tokens before its example, equations about 91 with considerable symbolic load. For the other four sections besides Graphs, the first *answer input visible without opening a disclosure* sits at 2077/2640, 2455/2947, 2977/3776 and 2593/3123 px respectively. Easy access to an explanation differs from access to retrieval.

Controls count rendered buttons, summaries, inputs and anchors per section, including utilities, excluding global navigation. Groups collapse each radio set into a single choice. These are available across a section, **not simultaneous CTAs**. A typical open check offers choose, check and hint. A wrong response can offer read, solution, similar and practice or next at once. Thinking tasks exclude passive reveals and optional attempts at worked examples. The single graph explorer offers many settings but receives one exploration count.

### Close reading in lesson order

1. **Describing motion · medium.** The opening 12 out, 4 back drawing does much more than the five-definition table. It gives away both results immediately. Ask where the walker finishes before labelling the two lengths. `distance-and-displacement`, the “Every other quantity” table, scalar/vector paragraph and average formula panel currently precede [A walk that turns back](student-ux/12-walk.png). Bring the 20 s comparison beside the drawing. Preserve the reference list and Δ definitions below. The acceleration warning between the walk and swimmer changes task too soon. End the first sequence with the swimmer’s 30 m in 50 s, compare 0.60 to 1.4 and offer a pause. Move the sign warning to the next bridge.
2. **Graphs · very high.** About 45 tokens before the explorer is an excellent counterexample to “too much before doing”. The problem is the long gap *after* doing. At 390 the explorer starts at 553, ends at 1212 before expansion. `reading-velocity-graphs` alone takes 1290 px. The next checks start at 2565 and 3654. [Sketch](student-ux/ex-sketch-a-motion.png) starts at 3756. `area-with-signs` at 4459, [Starting backwards](student-ux/ex-starting-backwards.png) at 4699, [robot](student-ux/18-robot.png) at 4994. At desktop the robot starts at 3887. Move it beside the graph. Separate the reversing-car position example from the shape table. Keep the excellent three aligned graphs, then the ramp’s reversal and rest. Give `curved-lines` and `secant-tangent` their own question-led heading. The final cyclist tangent check measures velocity, not the opening area goal.
3. **Equations · high symbol density.** Four equations followed by four near-identical rows require matching before a reason to choose. Start with [the 72 km/h car](student-ux/ex-converting-units.png). Ask which unknown is unnecessary to find acceleration. Reveal one matching expression, then show the whole chooser once. Condition first. Retain [eliminating time](student-ux/ex-deriving-the-equations.png), the zero-acceleration exception, velocity graph area derivation and skydiver counterexample as a separate deep step. The substitution MCQ cannot establish a complete derivation.
4. **Free fall · high, two jobs.** [Vertical throw](student-ux/ex-up-and-down.png) and the phrase about gravity still acting at the top work well. The 101-word paragraph repeats the conclusion just before asking it. Predict first, then use three velocity arrows and one invariant acceleration. Stop there before the apparatus. In [Method and analysis](student-ux/ex-finding-g.png), timing, h, repeats, plot, extraction and error are six obligations in one paragraph. Keep the unaided paper task, separate those clauses visually, offer method prompts on request. [Sample readings](student-ux/ex-sample-readings.png) should sit beside a best-fit line with the two chosen coordinates. Explicitly separate single-drop bias from a slope estimate. Do not infer an experimental explanation from one axes MCQ.
5. **Motion in two directions · high near the end.** The horizontal/vertical table and equal time intervals give intuition before maths. Ask which marble lands first **before** the heading gives away the answer. In [Off the edge](student-ux/ex-off-the-table.png), first secure fall time and horizontal distance, then velocity magnitude and angle. For [the angled kick](student-ux/ex-kicked-at-an-angle.png), expose one diagram and a sign choice before the five steps. Keep the symmetry check conditional on equal heights. Speed at the apex tests components. It does not answer the lesson’s opening reversal puzzle. Bring that puzzle back at the end, with an optional link to the position table.

There are natural subject breaks and well-labelled elements, but no section estimates, visible remaining tasks or acknowledgement of a logical stopping point. The 17 px/28.9 px prose rhythm, 42 rem cap, slate-on-white surface, cyan active state, maths alignment and sparse warning rails deserve protection. On narrow screens a figure, caption and controls can occupy different swipes. A blanket spacing increase would lengthen the hardest stretches.

## What next?

Each column tests the **visible promise**, even if the backend works. ✓ clear, ~ implied / incomplete / competing, × absent or misleading, – inapplicable. **Place** where I am, **Task** what to do, **Why** benefit, **Cost** remaining effort, **Press** predictable outcome, **Done** completed work, **Next** path forward, **Leave** safe return, **Saved** persistence feedback. A × is not automatically a defect. For instance, a transient prediction can be explicitly disposable.

| State | Place | Task | Why | Cost | Press | Done | Next | Leave | Saved | Decisive cue or gap |
|---|---|---|---|---|---|---|---|---|---|---|
| Fresh Home | ✓ | ✓ | ✓ | ~ | ✓ | – | ✓ | – | – | Search dominates |
| Search hits | ✓ | ✓ | ~ | × | ~ | – | ~ | – | – | Same subtitle on two displacement hits |
| No results | ✓ | ~ | ~ | × | ✓ | – | ~ | – | – | Requires better vocabulary |
| Notes directory | ✓ | ✓ | ~ | × | ✓ | ~ | ✓ | ~ | – | Course before community |
| Subject | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ~ | ~ | Start 2.1, one topic ≠ one sitting |
| Chapter | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ~ | ~ | Five destinations |
| Lesson beginning | ✓ | ~ | ✓ | × | ✓ | × | ~ | ~ | × | Opening puzzle, unclear scope |
| Middle | ✓ | ~ | ~ | × | ~ | ~ | ~ | ~ | × | Anchor tracks position, no visible progress |
| Before graph | ✓ | ✓ | ~ | ~ | ✓ | – | ✓ | ~ | × | Predict or skip, stakes implicit |
| Initial reveal | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | × | × | Change final velocity |
| After exploration | ✓ | ~ | ~ | × | ~ | × | × | × | × | Old answer and no adjacent transfer |
| Folded check | ✓ | ~ | ~ | ~ | ~ | ~ | ~ | ~ | × | Relevant prompt easy to pass |
| Before submission | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ~ | Q count clear, draft survival implicit |
| Hint | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ~ | ~ | Effect on clearance unclear |
| Correct answer | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ~ | Explanation and Next |
| Incorrect answer | ✓ | ✓ | ✓ | ~ | ~ | ✓ | ~ | ✓ | ✓ | Similar competes with Next, tomorrow promise |
| Extra miss | ~ | ~ | ✓ | × | ~ | ~ | ~ | ~ | ✓ | No explicit return number |
| Worked steps open | ✓ | ✓ | ✓ | ~ | ✓ | ✓ | ~ | ~ | ~ | Try or move on |
| Explanation detour | ~ | ~ | ✓ | × | ~ | × | × | ~ | × | Resume far below |
| Section saved | ✓ | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ✓ | Toast opens Dashboard, item off screen |
| Lesson end | ✓ | ~ | ~ | × | ~ | ~ | ~ | ~ | ~ | Practice, read, cards, previous |
| Marked read | ✓ | ~ | ~ | × | ~ | ✓ | ~ | ~ | ~ | Tick alone, no return to puzzle |
| Quick | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ~ | ~ | Explain this restores section |
| Practice setup | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ✓ | ✓ | ✓ | Focus hidden in More options |
| Mixed results | ✓ | ~ | ✓ | ~ | ~ | ✓ | ~ | ✓ | ✓ | More prominent retry than explanation |
| Results solution shortcut | ✓ | ~ | ✓ | ~ | × | ✓ | ~ | ✓ | ~ | Nested disclosure stays shut |
| Perfect short set | ✓ | ~ | ~ | × | ~ | ✓ | ~ | ✓ | ✓ | Another set, weak ending |
| Empty mistakes | ✓ | ✓ | ✓ | ~ | ✓ | – | ✓ | ~ | – | Start practising |
| Populated, waiting | ✓ | ~ | ✓ | ~ | ~ | ✓ | ~ | ✓ | ✓ | Tomorrow, history folded |
| Interrupted Home | ✓ | ~ | ~ | × | ~ | × | × | × | × | No practice resume |
| Interrupted Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ~ | Accurate 2/5 |
| Dashboard, saved | ✓ | ~ | ~ | ~ | × | ✓ | ~ | ~ | ~ | Closed sign-in beside work |
| Tomorrow Home | ✓ | ✓ | ~ | ✓ | ~ | ~ | ✓ | ~ | ~ | Names one but opens two |
| Tomorrow Dashboard | ✓ | ~ | ~ | ~ | ~ | ✓ | ~ | ~ | ~ | Due action secondary on observed load |
| Due notebook | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | Strongest preparation for review |
| Hinted delayed success | ✓ | ~ | ~ | ~ | ✓ | ~ | ~ | ✓ | ✓ | Right now, still due tomorrow |

## Public comparisons

I browsed public pages via web retrieval, including their text, navigation, figure descriptions and visible action labels. This comparison concerns their accessible structure. No subscription, logged-in workflows, submitted competitor answers, hidden solutions, scheduler or speed claims. Public snapshots can differ from a live account. I did not reuse assets or teaching prose.

| Observed public surface | Advantage there | Advantage here and decision |
|---|---|---|
| Save My Exams [Home](https://www.savemyexams.com/), [9702 Motion Graphs](https://www.savemyexams.com/a-level/physics/cie/25/revision-notes/2-kinematics/2-1-equations-of-motion/motion-graphs/) and [question directory](https://www.savemyexams.com/a-level/physics/cie/25/topic-questions/) | Qualification, board, resource and topic taxonomy. Area and the two gradients have separate destinations. Easier to name one skill. | r/alevel’s direct section search cuts out decisions. Give each graph task a meaningful internal link without multiplying pages. |
| [Area under a velocity–time graph](https://www.savemyexams.com/a-level/physics/cie/25/revision-notes/2-kinematics/2-1-equations-of-motion/area-under-a-velocity-time-graph/) | Author, reviewer, date and code are legible in the hierarchy. The worked route names scale, dimensions and conversion before calculating. | Our signed reversal, wrong-answer diagnosis and editable endpoint can connect meaning to arithmetic better than a static worked route. Add “Where did 9 and 1 come from?” inline and show verified provenance only when true. |
| [Gradient of a displacement–time graph](https://www.savemyexams.com/a-level/physics/cie/25/revision-notes/2-kinematics/2-1-equations-of-motion/gradient-of-a-displacement-time-graph/) | Brief rules, worked visual transformation, exam cue, adjacent topics and direct exam-question link. | Our value-table alternative and feedback allow independent checking. Keep the adjacent action without interrupting study with sign-up promotions. |
| [Equations of Motion MCQs](https://www.savemyexams.com/a-level/physics/cie/25/topic-questions/2-kinematics/2-1-equations-of-motion/multiple-choice-questions/) | I could see a set estimate, difficulty bands, indexed items, marks, answer controls and a related-notes route before submission. | Our three-question option and mistake-specific next day are better suited to 11 pm than a long bank. Provide a relevant example before surrendering an attempt. Avoid implying equivalent exam grading. |
| [Physics & Maths Tutor CAIE Kinematics](https://www.physicsandmathstutor.com/physics-revision/a-level-caie/kinematics/) | Efficient resource index, paper relevance and explicit coverage caveat for unavailable mark schemes. | Less assembly here for a struggling learner. Keep “unmapped” resources away from the core path and give exam revisers precise scope. |
| [Brilliant’s public equations wiki](https://brilliant.org/wiki/laws-of-motion/) | Groups definitions and graphical representations, connects rates conceptually. | Our actual manipulator can show a specific causal change. Ask for a comparison, keep the representation stable and finish with an independent question. This says nothing about the paid course. |

The opening is to **remember the particular misunderstanding**, provide an accessible manipulation, and come back with a genuinely different representation. The clearest competitive weakness is having to hunt for the right next calculation inside an otherwise well-designed reader.

## Evidence for teaching decisions

The [Cambridge 9702 syllabus, printed p. 17](https://www.cambridgeinternational.org/Images/664565-2025-2027-syllabus.pdf#page=17) includes nine 2.1 outcomes. They span definitions, representations, area, both gradients, derivation and application, experiment and perpendicular motion. Preserve all of them. This mapping is a design check, separate from edition/update and academic verification.

| Evidence and boundary | Application here, to validate |
|---|---|
| The US Institute of Education Sciences rates spacing, alternating worked solutions and problems, and pairing visual and verbal representations as supported by moderate evidence in its [practice guide](https://ies.ed.gov/ncee/wwc/PracticeGuide/1). It distinguishes stronger support for re-exposure through quizzes from weaker support for introductory pre-questions. | Put the diagram beside the sign explanation, let students reveal one model calculation, then take away the labels on the robot. Keep prediction low stakes and optional. A correct guess alone says little. |
| Repeated testing improved transfer to new inferential questions in Butler’s [experiments on passages](https://pubmed.ncbi.nlm.nih.gov/20804289/). That population and task differ from a teen doing graphical physics. | Use the robot for immediate independent calculation and retain the shuttle for a different, later problem. Ask the learner to explain the change of sign. Do not claim durable learning from a click. |
| [Cepeda and colleagues](https://pubmed.ncbi.nlm.nih.gov/16719566/) found spacing effects depend on timing and retention interval in verbal recall. | Next-day retrieval is defensible as a trial. No evidence here that 24 hours is optimal or that a single cleared task equals mastery. Preserve review history. |
| The [Wisniewski, Zierer and Hattie meta-analysis](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2019.03087/full) found substantial variation with the information feedback conveys. | Keep the diagnostic “10 m is the distance” explanation and a next action that changes one thing. After two misses offer a smaller comparison. Avoid praise that says nothing about the method. |

**Design hypotheses.** Holding a sign convention, changing graph type and finding a hidden check at once probably adds avoidable mental effort. Split at changes of task, not a universal word limit. First show the two triangle areas, then leave one for the learner, then hide both in the transfer question. Keep advanced readers free to skip. Reduce maths anxiety by making the first prediction reversible in spirit, naming the part that was right, and marking what is private or scored. A small earned completion and permission to stop may support self-efficacy. Test with explanations and unaided choices rather than time-on-site.

## Ranked issues

Locations are in the rendered product, with reproductions above and exact implementation targets in the [plan](../plans/physics-student-experience-implementation.md). Within severity, order reflects expected learner harm and confidence, not measured frequency. **F** confirmed behaviour contradicting a promise, **U** observed usability friction, **E** teaching concern, **V** visual concern, **H** design hypothesis, **G** invitation gate. Confidence H/M in evidence, not in conversion impact. S = local component/content edit, M = multiple cooperating surfaces, L = cross-cutting work, Human = requires named people. All educational changes require review even when effort is S.

| ID · priority · class/confidence | Exact place and evidence | Learner cost and proposed replacement | Size · acceptance test |
|---|---|---|---|
| SAFE-01 · P0 · G/H | [Teacher record](physics-phase-7-5-teacher-review.md), [footer](student-ux/21-read.png) | Draft teaching and marking can look authoritative. Keep invitations closed. Match independent decisions to served versions and make draft status visible at entry in rehearsal. | Human + S · reviewed manifest, 5 sections, 51 current questions or reconciled replacements, marking policy, rubrics and 9/9 ready with no serious open issue |
| SAFE-02 · P0 · G/H | [Protocol prerequisites](physics-phase-7-5-beta-protocol.md), [clean check](student-ux/08-clean.png) | Local readiness could be mistaken for participant clearance. Set consent, guardian arrangements, provider disclosure, profiles, retention and withdrawal before recruitment. | Human · named operator, removal rehearsal, two internal dry runs, appropriate device route, written owner decision |
| EDU-01 · P1 · E/H | [Explorer changed](student-ux/17-negative.png), top right | Learner sees mutually incompatible values and a completed instruction. Label original vs now, update or retire prompt and give a restore action. | M · +6→0 says 12/12, −2→0 says −4/4 with no stale command, also after Compare |
| FLOW-01 · P1 · U/H | [After graph](student-ux/07-still.png) to [robot](student-ux/18-robot.png) | Transfer buried behind unrelated decisions. Surface the existing robot immediately after optional triangle working. | M · next signed-area attempt one action from reveal, same version, no duplicate or reserve consumption |
| FLOW-02 · P1 · U/H | [First lesson](student-ux/11-first.png), [middle](student-ux/06-after.png), [footer](student-ux/21-read.png) | One long assignment, no sense of enough. Give a local goal, approximate effort, current step, closing statement and safe stop. | M · all five show scope, position and next step, read flag remains manual, no auto-credit |
| BUG-01 · P1 · F/H | [Solution shortcut](student-ux/44-first390.png), [nested disclosure](student-ux/75-row.png) | Learner asked for steps but sees their error again. Open and focus the actual solution once loaded. | S/M · one activation exposes step 1 without another tap, slow responses and keyboard covered |
| FLOW-03 · P1 · U/H | [Read link landing](student-ux/34-read.png), [results return](student-ux/72-back.png) | Context vanishes near another question. Add local return to the exact attempt and separate explicit reading return from question focus. | M · Q1 flag, answer, choice order and set survive both ways. No new set or unrelated anchor |
| BUG-02 · P1 · F/H | [Dashboard invite](student-ux/40-half.png), [menu](student-ux/80-menu.png), [403](student-ux/29-sign.png) | Guest is encouraged to open a closed route to preserve work. Suppress those invitations only in closed rehearsal. | S · no guest-only authentication CTA in either layout, normal accounts unchanged, direct routes still blocked |
| BUG-03 · P1 · F/H | [Save → Open](student-ux/83-toast.png) vs [actual list](student-ux/84-target.png) | Saving appears to fail. Resolve focus and scroll after data arrives. | S/M · first named saved item in view at 320/390 on navigation and reload, no scroll stealing |
| FLOW-04 · P1 · U/H | [Interrupted Home](student-ux/39-home.png), [Dashboard](student-ux/40-half.png), [day one](student-ux/49-dash.png) | Student can miss a surviving set or tomorrow’s priority. Reuse one ranked recommendation and expose late due work with count. | M · 2/5 resumes Q3 on both, two due items clearly disclosed, no focus or target swap |
| VIS-01 · P1 · V/H | [Short screen](student-ux/slide-320.png), [tablet](student-ux/slide-768.png) | Adjustment and effect separate. Put compact live values beside focused controls when chart cannot stay in view. Stabilise changing description height. | M · end control, its value and consequence simultaneously readable at all five sizes without overlay |
| EDU-02 · P1 · E/M | [Train-sign reply](student-ux/32-train-sign.png), `p21-train-sign` | Extrapolation from one instant may teach unjustified constancy. Qualify it or remove the extrapolation. | S + teacher · all replies, steps and prompt agree on assumptions, reviewed version preserved |
| FLOW-05 · P2 · U/H | [Search miss](student-ux/74-no.png), [ambiguous pair](student-ux/02-search.png) | Student lacks exact term. Add narrowly reviewed synonyms and discriminating descriptions. | S · “changing direction” surfaces graphs, existing exact queries still pass by keyboard and touch |
| FLOW-06 · P2 · U/H | [Quick](student-ux/24-quick.png), [setup](student-ux/68-options.png) | Diagram recall requires leaving, focused short set hidden. Include one visual and contextual 3-item offer with whole-topic option. | M · conditions precede use, focus and count known before start, Explain returns correctly |
| EDU-03 · P2 · E/H | `choosing-an-equation`, `top-of-the-flight`, `finding-g`, `time-to-fall` | Repeated formulae and answer-first headings shift work from reasoning to recognition. Reorder as detailed above, keep write-first tasks. | M · all nine mapped, no revealed prompt answers before prediction, derivation and experiment still independently possible |
| FLOW-07 · P2 · U/H | [2/2 hinted](student-ux/56-done.png), [3/3](student-ux/71-short.png) | “Everything right” beside an open review invites doubt. State what changed, why, when to return and an explicit finish. | S · hinted, unhinted, extra, skipped and exhausted states match notebook without false clearance |
| TRY-01 · P2 · H/M | [Second miss](student-ux/36-twice.png), [0/3](student-ux/78-zero.png) | A struggling student may keep guessing or quit. Test one voluntary simpler decision and solution-first hierarchy. | M · no penalty or extra recorded attempt, direct Next still works, observe unaided explanation |
| VIS-02 · P3 · V/H | [Dashboard](student-ux/22-dashboard.png), [cards](student-ux/65-cards.png), [end](student-ux/21-read.png) | Physics appears in studying and addable lists, unrelated deck competes. Clarify pinning and keep generic resources on course. | S · one clear subject state, no implied Kinematics deck, library and return still work |

**Retest against history.** I read the [original direction](../plans/physics-9702.md), [pages](../plans/physics-9702-pages.md), [quality](../plans/physics-9702-quality.md) and [7.5 plan](../plans/physics-phase-7-5.md) in full after first impressions. I inspected the map through Kinematics handoffs, [7.5 progress](../plans/physics-phase-7-5-progress.md), [rehearsal](../plans/physics-phase-7-5-rehearsal.md), [corrections](../plans/physics-phase-7-5-remediation-progress.md), [original audit](physics-phase-7-audit.md), [verification](physics-phase-7-5-verification.md), [remediation evidence](physics-phase-7-5-remediation-verification.md), teacher pack and protocol. A06 discovery and A11 reflow largely hold. A12 row alignment works but BUG-01 remains. A07 closed-account language is inconsistent. A19 exact anchors work on entry but paths diverge on return. The selected A01/A20 probes worked. I did not rerun the historic grading matrix, privacy, cache, account or publication audits.

## Invitation decision

**No student invitations yet.** Keep the existing moderated [protocol](physics-phase-7-5-beta-protocol.md). Verify the teacher’s identity, served revision list, numerical policy, independent solutions, distractors, diagram alternatives, shared example for 2.1.5, experiment timing and written scoring. Do not equate code coverage with educational clearance. Leave reports off by default and paid drafting off. Resolve privacy, consent and guardian process, scope of third parties including the sign-in provider, access, storage, retention, withdrawal and removal. Provide one persistent isolated profile each, a supervised approved phone setup and two unaided internal rehearsals. Keep accounts out pending a two-account test. Do not expose the dev server.

My additional pre-invite priorities are EDU-01/02, BUG-01/02/03 and an unaided dry run of FLOW-01/03/04 and VIS-01. Fix any blocked route before a participant uses it. The full redesign can wait. Preserve the first five outcomes even on failure. Require 4/5 unaided on **each** combined task, no unresolved critical problem, identify and correct the top three, then test seven with the proposed 6/7 threshold agreed in advance. Separate genuine later attempts from scripted and scheduled returns. Record assistance and failures, never treat these scores as student satisfaction.

**Limits.** Headless Chromium plus a [390 WebKit arrival](student-ux/86-webkit.png) and [reduced-motion slider check](student-ux/87-webkit.png), no physical device, native keyboard, real zoom, screen-reader, measured low-bandwidth test, logged-in identity, live scheduling, staff operation, complete bank review, external reporting or participant data. See the [first 320 prediction](student-ux/graph-320.png), [robot miss](student-ux/19-miss.png), [calculator](student-ux/37-calc.png), [short set](student-ux/69-short.png) and [mixed result](student-ux/43-results390.png) for additional evidence. Automated project checks ran without the optional database suites. No claim of production readiness.

## Expert ratings

These are judgement calls on this build, not a scale validated with learners. Overall is holistic. A strong correction matters more to this task than a beautiful first screen.

| Dimension | /10 | Reason |
|---|---:|---|
| First impression | 8 | Immediate, credible route into a topic |
| Visual design | 8 | Thoughtful contrast, type and diagrams. Some dense control states |
| Navigation | 7 | Direct links excel, return paths diverge |
| Cognitive load management | 5 | A small question becomes a very large undertaking |
| Conceptual support | 8 | Signs, units, changing representations and real counterexamples |
| Interactivity | 7 | Good manipulator and substantive checks, many easy to miss |
| Feedback | 8 | Specific to misconceptions, weakened by stale context and hidden working |
| Sense of progress | 5 | Solid session evidence, poor closure during reading |
| Motivation to continue | 6 | Genuine insight, little immediate proof of independent success |
| Mobile | 6 | Good reflow, costly scrolling and displaced destinations |
| Overall | **7** | A valuable learning loop that still makes the student assemble it |
