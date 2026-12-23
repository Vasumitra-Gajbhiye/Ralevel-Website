# A complete learning moment inside the notes

**Decision proposal · r/alevel · Physics 9702, 2025–27 AS · 2.1 Equations of motion**

[Observed problems and screenshots](../audits/physics-student-experience-audit.md) · [Build order and tests](physics-student-experience-implementation.md)

## The change I would make first

A student types “changing direction”, opens Motion graphs, predicts 10 m, sees why the last metre counts backwards and tries a new graph before encountering another topic. They can finish there. If they stay, the next question is “Can you be moving backwards and still be in front of the start?” That is a reason to keep reading.

Choose **A, improved continuous notes with short guided activities in place**. Keep the existing quick projection and practice engine. One document, one default entry, no new mode choice, no locked sequence. Give each meaningful problem a beginning, an opportunity to do something and a clean exit. Test the graph sequence before applying this elsewhere.

The [audit](../audits/physics-student-experience-audit.md#how-large-is-the-lesson) measured 7,405 px of graph material alone on a typical phone. The strongest part took one prediction. Moving the useful next task is cheaper and easier to reverse than fragmenting the entire reader. All proposed educational text below is illustrative draft material for independent Physics review.

## Comparing the alternatives

A retains a continuous detailed page and the existing compact revision view. B makes the primary detailed experience a sequence of discrete screens. C adds a selectable guided route alongside the full reader and Quick. Assume the same academic content and assessment rules in all three. The judgements are predictions, not measured results.

| Criterion | A · Continuous, with guidance in context | B · Guided micro-lessons | C · Three distinct experiences |
|---|---|---|---|
| Cognitive load | One active problem, context available. Requires strong headings. | Lowest visible density. Risk of moving facts out of sight. | Low inside a good path, extra cost choosing and switching. |
| Understanding | Can compare graph, example, explanation and proof. Easy to skim past a check. | Can control order and fade help. Risk of following clicks mechanically. | Flexible, but equivalence across routes must be demonstrated. |
| Autonomy | Jump, skim, backtrack or print. | Needs escape, skip and map. Otherwise restrictive. | Most options if their differences are understood. |
| Initial engagement | Direct answer from search, no onboarding. | Strong first task when the system guesses intent well. | A mode decision can precede the first win. |
| Retention | Good if a fresh attempt follows and tomorrow works. | More retrieval opportunities, no guarantee of thought. | Same potential if task history is shared correctly. |
| Mobile | Keeps native scroll. Requires short local sequences. | Good focus. Repeated transitions and missing diagram context are risks. | Modes, position and restoration all compete for space. |
| Accessibility | Semantic document, find, headings, fragments, minimal focus changes. | Manage announcements, focus, back, motion and persistent context every step. | All A and B paths plus accessible switching. |
| Discoverability | Each heading and example can be linked. | Hidden steps need addressable state and search previews. | Search needs a default destination and stable route across modes. |
| Revision | Excellent for lookup plus current Quick. | Slow for a single condition or a derivation halfway through. | Excellent if the student recognises the right entry. |
| Maintenance | Reorder existing blocks, shared review. | More instructional boundaries and transitions to author. | Single source possible, three presentations to verify. |
| AI-assisted drafts | Typed blocks with checked references and explicit teacher review. | More chances for invented links, missing prerequisites and thin questions. | Must prevent drift in ordering, hints, variants and claims across projections. |
| Engineering | Smallest. Existing rail, view, disclosure and answer contracts. | New navigation, step restoration, cross-step state and regressions. | Highest. All B costs plus synchronisation and switching. |
| Other subjects | Works for calculation, argument, experiment and annotated text. | Stronger fit for procedural material than an extended argument. | Broad potential, highest ongoing review cost. |

**When to reconsider.** If students can solve the graph but lose their place despite improved grouping, prototype one focused region using the same blocks. Compare unaided transfer, time to the relevant task, context switches and ability to find a formula. Adopt a dedicated guided route only if it helps beginners without damaging lookup, accessibility or teacher review. Preference for a shorter page alone is weak evidence.

## Information architecture

```text
Home search / Notes directory / Dashboard task
  Physics 9702 · AS · exam years
    Kinematics                                      optional overview
      2.1 Equations of motion                       a reference and study page
        Notes [default]     Quick revision          same section identity
        1  Describing motion                        path vs change in position
        2  Motion graphs                            area, slope, sketch, tangent
        3  Equations for uniform acceleration       choose, solve, derive
        4  Free fall and measuring g                prediction, experiment
        5  Motion in two directions                 time and components
        Practice                                    leaves the reader
          Check → explanation → another attempt → results
            Review mistakes → new question later → outcome
```

- **Home.** Keep desk illustration, single search field and existing top navigation. For “displacement”, use secondary text “How far did you travel?” and “Work out signed area when direction changes” above compact course metadata. Use reviewed vocabulary, not a new conversational search service. If returning, put one actionable line below search before generic shortcuts. Example “Resume question 3 of 5 · Two answers saved here”. Only show saved after confirmation. Keep a due alternative if relevant.
- **Course.** Keep the honest one-topic label and lesson-first route. Chapter is a map, not an extra mandatory click. A secondary line for Motion graphs says “Start with a turn on a velocity graph”. Existing links to legacy notes, papers, decks and community stay in the course.
- **Reader.** Start with a task small enough to picture. At the top show “2.1 · Five sections. Start anywhere.” Then “If you turn back, how far have you really moved?” Primary “Try the walk”, text link “Go to motion graphs”. A direct search goes straight to its destination, bypassing this introduction. Avoid a new hero, modal, floating assistant or row of mode cards.
- **Position.** Keep the five canonical fragments, edition and Quick query. On wide screens, expand only the current section’s optional local contents. On small screens Sections opens the existing sheet, with the current task indicated. Escape returns focus. Selection focuses the destination heading below sticky UI. Passive scroll only replaces the address, deliberate jumps preserve a useful Back path. Explicit valid target beats stored progress. A removed target opens the nearest valid parent with notice.
- **Time.** Initially use concrete scope such as “One graph and one question” or “Paper and pencil useful”. The illustrative minute estimates below are hypotheses for moderator testing. Publish approximate ranges only after observing actual completion, never count down or label slow students.
- **Study state.** Section number indicates location. A hollow dot means available, an active line means here. “1 check answered” means a response exists, including an incorrect one. A tick reserved for an explicit action has text. Reading and solving remain separate. No points, percentages pretending to be mastery, automatic streaks or pressure to finish.

## Layout and interaction

### Desktop · first encounter

```text
r/alevel      Home    Revision notes    Past papers    Flashcards    Dashboard   More
─────────────────────────────────────────────────────────────────────────────────────
2  Kinematics            Notes     Quick revision                  Practice  ↗
2.1 Equations of motion  ────────────────────────────────────────────────────────────
                         Section 2 of 5     Motion graphs                  Save ⌑
  Describing motion      What counts when the direction changes?
▌ Motion graphs          One graph and one question
    Area and direction
    Position             Velocity changes steadily from +6 to −2 m/s in 4 s.
    Acceleration         ┌─────────────────────────────┐  Predict the displacement
    Sketch and compare   │ velocity / m s⁻¹            │  after 4 seconds.
    Tangents             │ +6 ●                        │
  Uniform acceleration   │      ╲                      │  ( ) −2 m      ( ) 8 m
  Free fall              │       ╲                     │  ( )  9 m      ( ) 10 m
  Two directions         │  0 ─────╲──────── time / s   │
                         │          ╲● −2              │  [Check prediction]
  Saved sections         │     0    3 4                │  Explore without guessing
                         └─────────────────────────────┘
                         Table of values             This prediction isn’t scored.
                         ────────────────────────────────────────────────────────────
                         Next in this section · Moving backwards and position
```

Keep the current broad study wrapper, 240 px rail and 42 rem prose measure. Use the extra width for the diagram and one adjacent task. At intermediate widths, switch to a stacked question when axes or choice labels would be cramped. Limit the sticky area to site and view navigation plus the existing current-location line if necessary. Do not pin another progress bar.

### Phone · two moments, same document

```text
390 px · arrival                  After Check and end set to zero
┌──────────────────────────────┐  ┌──────────────────────────────┐
│ r/alevel                  ☰  │  │ Sections   Notes Quick Pract.│
│ Sections  Notes Quick Practice│  │ 2/5 · Motion graphs          │
│ 2/5 · Motion graphs       ⌑  │  │ Velocity / m s⁻¹             │
│                              │  │ 6 ●                          │
│ How far after the turn?      │  │    ╲    +12 m                │
│ One graph + one question     │  │ 0 ──╲────●── time / s        │
│ +6 to −2 m/s in 4 s          │  │      0   4                   │
│ [graph, axes, table link]    │  │ End velocity       0 m/s     │
│ Displacement after 4 s?      │  │ [−] ──────●──────── [+]      │
│ ( ) −2 m       ( ) 8 m       │  │ Now both are 12 m.           │
│ ( )  9 m       ( ) 10 m      │  │ No backwards part remains.   │
│ [Check prediction]           │  │ [Try the robot graph]        │
│ Explore instead              │  │ Show the calculation         │
│ This isn’t scored.           │  │ Explore other speeds         │
└──────────────────────────────┘  └──────────────────────────────┘
```

The drawing is schematic. Retain the full accessible name Practice. Use 16 px side gutters, 16–18 px prose, comfortable line height and a 44 px target for primary actions and steppers. Let controls wrap and support larger text. Use one quiet blue action per decision area. At 320 × 640, avoid sticky graphics consuming the screen. Place a live text summary or compact equivalent immediately beside the active control. On taller phones measure both bars and location line before sticking a chart. When insufficient height remains for controls, unstick. Keep labels and table available everywhere. No horizontal swipe required for algebra.

**Visual grammar.** White reading surface, slate explanation, cyan active marker, dark blue actions. Use one soft background for a live task. No enclosing card per paragraph. Space headings more than the text they introduce. Put conditions next to expressions. Use short, aligned equations and consistent units. Hatch backwards area and name its sign. Use green or amber only with text and a distinct icon. On commit, update the local line in place, e.g. “Answer saved here · 1 graph checked”. Respect reduced motion. Reserve dimensions for labels so a second press lands on the same button. Avoid celebration overlays.

## Worked redesign · Motion graphs

This uses the existing explorer, area comparison, robot, trolley and later shuttle. Preserve the distinction between a free prediction, a marked answer and a later fresh attempt. Never reveal the reserved question in the lesson. All quoted copy below is proposed.

| Moment | What the student sees and does | System response and reason |
|---|---|---|
| 1 · Arrive | “A cart moves forwards at 6 m/s. Its velocity changes steadily to −2 m/s in 4 seconds. What is its displacement?” Plot, labels and Show values together. | Use positive forwards. Show the unshaded line on arrival. No explanation table ahead of the task. A link “Distance or displacement?” gives the short walker comparison. |
| 2 · Commit a prediction | Four existing options, −2, 8, 9, 10 m. “Check prediction” or “Explore without guessing”. | Empty selection focuses the first choice and asks for a prediction or skip. Skip goes to the same teaching, without a result. No attempt, score, missed skill or penalty. |
| 3 · Explain the chosen idea | Highlight the crossing at 3 s, positive triangle +9 m, hatched contribution −1 m. “What happened in the last second?” | Show the appropriate response below. Link the explanation to the two graphical regions and equivalent data rows. Keep it visible without relying on colour or hover. |
| 4 · Supply missing maths | “Where did 9 and 1 come from?” opens two lines and a small triangle guide. | 0–3 s gives ½ × 3 s × 6 m/s = 9 m. 3–4 s gives ½ × 1 s × (−2 m/s) = −1 m. The units reduce to metres. Displacement 9 − 1 = 8 m. Distance 9 + 1 = 10 m. Keep negative sign in the first calculation, avoid subtracting a negative twice. |
| 5 · Change one thing | “Keep the start and time fixed. What if the cart just stops at 4 s?” End velocity slider and ±. “Set end to 0” alternative. | At −1 update live displacement to 10 m and distance to about 10.57 m. Collapse original verdict into “First graph · 8 m displacement, 10 m distance”. At 0, “Both are 12 m. Nothing went backwards.” No second verdict in the live area. |
| 6 · Offer transfer | “Can you tell the two quantities apart on a different journey?” Primary “Try the robot graph”. Secondary “Explore other speeds”. | One activation reaches the existing `Displacement when a robot turns back` check, with its own values and hint. Keep a normal route past it. No unrelated concepts in between. |
| 7 · Independent attempt | The robot velocity goes from +4 to −2 m/s over 6 s, crossing at 4 s. Axis values on chart and in table. “What is its displacement after 6 s?” | No shaded answers until submission. Hint if requested, “Where does it turn? Mark that time first.” Record hint through the current engine. Existing four answers and current authorised feedback govern the mark. |
| 8 · Feedback | For 6 m, “Yes. It went 8 m forwards and 2 m back. It finished 6 m ahead.” For 10 m, “You found the total distance. Which of those metres took it back towards the start?” | On a miss show the existing worked solution on request. ½ × 4 × 4 = 8 m and ½ × 2 × 2 = 2 m backwards. Feedback names the last two seconds. On 8 m isolate the omitted return. On −1 m distinguish gradient from displacement. Review all distractor explanations against the pinned version. |
| 9 · Recover | On a second miss offer “Walk through the last part”. Picture 8 m forward, 2 m back. “Are you closer to the start now?” | A short ungraded comparison explains the sign without generating a new question. Offer the existing similar variant when available or an honest repeat. This step never clears tomorrow’s work. |
| 10 · Close | “You checked displacement when direction changes.” If missed, “Try this idea again tomorrow in this browser.” Primary “Can you be moving back but still be ahead?” Secondary “Stop here”. | Say what was actually done. Save a validated reading place if available. Stopping reveals where to return and lets the student leave. No requirement to mark five sections read. |

**Prediction branches.** These refer only to the original graph. Use the learner’s chosen value to decide which relationship needs explanation.

- **8 m** — “Yes. You counted the last metre backwards. The cart finishes 8 m ahead.”
- **10 m** — “That’s how far it travelled. In the last second it moves back 1 m. Its displacement is 9 − 1 = 8 m.”
- **9 m** — “That’s the position when the cart turns. It still moves for one more second, back towards the start.”
- **−2 m** — “The last point shows −2 m/s. That tells us how it’s moving at the end. For displacement, use the areas on both sides of zero.”
- **Skip** — “Above zero it travels forwards. Below zero it travels backwards. Let’s count the two parts.”

**Unscripted exploration.** Keep Area and Gradient, duration, endpoints, equal and negative cases, reset, compare and data table. Lead with the one relevant control and put the others in “Explore other speeds”. If start or duration changes, retire the original challenge. Offer “Restore first graph” and discuss the current values only. At −2 to 0 over 4 s show displacement −4 m and distance 4 m. Zero final velocity alone does not imply equality. When comparing, name fixed A and changing B and attach the live summary to B. Leave the description readable and announce a single settled update. A typed equivalent or stepper must achieve every state without dragging.

**Then build outward.** Ask about position using the existing 8 m head start and steady reverse at 2 m/s. After 1 s the object is +6 m away and approaching. After 7 s its displacement is −6 m and it is moving away. Same velocity, different position. Next switch to Gradient. Use Δv/Δt = (−2 − 6)/4 = −2 m s⁻² on the original plot. The slope remains negative even as the object changes direction. Now the scooter steepness check is relevant. Then compare three graphs, match and sketch the ramp journey, and finally separate tangent from secant. A student who came for a tangent can jump there immediately.

## The rest of 2.1, in teaching order

The rows are stopping places in the same page. No route transition is required to continue. Keep the eleven checks, seven examples and three self-check tasks. Each appears once. Suggested minute ranges are for the first activity in a row. Mastering a topic takes longer.

| Section and intended result | Sequence and disclosure | End signal and next step |
|---|---|---|
| 1a · Separate path and displacement · 2–3 min | “Walk 12 m out and 4 m back. Where are you?” Label the 8 m finish, then the 16 m path. Add 20 s. Compare 0.40 m/s forwards and 0.80 m/s speed in the current worked solution. Try the swimmer before changing subject. | “You compared the journey with the finish.” Link to signs, or skip to graphs. |
| 1b · Define quantities and signs | Reference table for all five quantities and units, direction, scalars, vectors and Δ. Place the negative-acceleration example just before slope reasoning and link to it here. | “Can something speed up going backwards?” On request pair −3 m/s with −2 m/s². No assessed completion from opening it. |
| 2 · Graph tasks · first activity 3–5 min | Signed area and robot as above. Optional harder [trolley example](../audits/student-ux/ex-starting-backwards.png) from −3 to +6 over 6 s yields −3 and +12 m, net +9 m, total 15 m. Then position, slope and scooter, representation matching, unaided ramp sketch, curved area, tangent and cyclist. | Close after each goal. “You found an instantaneous velocity from a tangent.” Offer “Choose an equation”. |
| 3a · Choose and solve · 3–5 min | “When can I use these?” Constant acceleration, straight line, chosen positive direction. Car brakes from 72 km/h in 40 m. Convert to 20 m/s. Which equation omits t? Reveal v² = u² + 2as, a = −5.0 m/s², then t = 4.0 s. One lookup table, condition adjacent. Apply to the different car check. | “You chose a relationship from the missing variable.” Offer paper derivation or jump to falling bodies. |
| 3b · Reconstruct | Definitions first. Ask the existing paper task before opening steps. Derive v = u + at and s = (u + v)t/2, eliminate t for v², address a = 0 separately. Show rectangle and triangle for s = ut + at²/2. Preserve skydiver boundary. Use the substitution check last. | “Check your derivation” compares named steps, never auto-grades written work. |
| 4a · Explain the apex · 2–4 min | Ask what changes at the top before the velocity and acceleration answer. Sketch velocity arrows up, zero, down alongside equal g arrows. Constant g, negligible drag, upward positive. Then 12.0 m/s worked throw, greatest height 7.34 m, return to same level in 2.45 s. | “Velocity can be zero while acceleration continues.” Offer “Measure g” with paper cue. |
| 4b · Design and evaluate an experiment | Retain apparatus and independent written task. Break prompt into timing and height, repeats and plot, sources of bias. Answers remain hidden. Compare method with steps, then sample readings, best-fit gradient and doubling it to 9.84 m/s². Ask axes check and explain fit assumptions. | “Compare your method with the checklist.” Distinguish reading a sample from carrying out an experiment. |
| 5a · Share time · 2–4 min | Ask which marble lands first before revealing the table. Align equal-time dots vertically. Table ball at 0.80 m and 1.5 m/s gives about 0.404 s, 0.61 m horizontally. Fade guidance before combining final velocity components. | “Different horizontal speeds, same fall time.” Offer the angled case. |
| 5b · Resolve components | On the launch diagram label u cos θ and u sin θ. Ask which changes. Work the 20.0 m/s, 40° example in stages, preserve 8.42 m, 2.62 s and 40.2 m plus independent plausibility check. Ask speed at apex on the different 30° kick. | “Only the vertical component vanishes at the top.” Return to the lesson puzzle, then offer a short set. |

### Closing the lesson

```text
Before you go
A car is reversing. Is it necessarily behind its starting point?
[Compare your explanation]   [See the two positions]

You answered 3 checks. 1 idea is due tomorrow.       example state only
[Practise 3 questions]   Mark lesson as read
Saved in this browser · Find your work on Dashboard
```

Reveal the answer in situ. The sign tells direction. Position requires initial position and accumulated displacement. Only display counts supported by evidence. If no work exists, offer “Try one graph question”. If a set exists, prefer “Resume question 3 of 5”. Mark lesson as read changes to “Marked read · Undo”, with a quiet status message. It is a personal mark and does not change question evidence. Keep Previous lesson as a plain navigation link. Remove the generic flashcard detour from this decision area until verified mappings exist.

## Cross-page contract

| Situation | Primary action | Secondary path and persistence |
|---|---|---|
| First opening | Start with the local question | Sections and Quick remain reachable. No forced tutorial. |
| Saved section | “Open saved section” on Dashboard, reveal the exact row after load | Filled bookmark toggles off, announce saved or removed and persistence scope. On failed save show Retry. Keep a direct link while the page is open. |
| Returning without a deep link | “Continue with signed area” if a validated task was deliberately reached | Else use existing section. Preserve edition, scope and view. Don’t treat a scroll through the footer as a completed goal. |
| Quick | Key condition, relationship, compact visual, one familiar error, recall, “Show answer” | “Explain this” returns to same task where available. Quick recall remains unscored. “Try 3 on motion graphs” shows actual availability. Standard Practice still opens setup. |
| Check or set | “Check answer” with actual quantity, unit and accessible control labels | Blank/malformed input stays editable. “Show a hint” states consequences during a delayed check. No duplicate submit on reload. |
| Practice detour | “Return to question 2 of 5” in context immediately above the linked explanation | Back does the same where possible. Resume control uses a validated local session, never an arbitrary redirect. No expiry of a draft just because the student reads. |
| Wrong once | Explain the mistake and offer a similar question, or “See the two steps” for a procedural gap | “Next question” remains visible. Describe extras as “Extra practice · your set stays at 2 of 5”. Label repeats. |
| Wrong twice on one idea | “Work through one step” before another independent try | Skip or pause. No additional telemetry to infer emotion. No invented progress. |
| Results after misses | “See the first worked solution” opens those steps and moves focus there | Follow with one fresh item if available. Keep score, flag, hint, first attempts and extras distinct. Group bulk actions below. |
| Perfect / partial / hinted | “Finish for today” or “Return to Motion graphs” | Offer another set quietly. Example “Both correct. The sign check is cleared. You used a hint on area, so it returns tomorrow.” Do not promise a fresh item if none remains. |
| Due review | “Check 2 ideas” with both names or “Sign of acceleration + 1 other” and one sentence of context | A visible “Just this one” if supported. A fresh, later, unhinted success alone clears. History remains. If exhausted, offer worked steps and an explicitly labelled repeat. |
| Guest, unavailable storage or offline | Say precisely what survived, e.g. “Not saved yet. Keep this tab open and retry.” | No sign-in request in a closed rehearsal. No silent upload or destructive recovery. Keep prior evidence when retrieval fails. |

## Reuse, governance and evaluation

Use current lesson revisions, block IDs, SVG figures, KaTeX, glossary, graph arithmetic, unit handling, mark submission, delayed selection, notebook and recommendation policy. Group blocks using small reviewed references. If a task needs unique copy, version and review it in the same workflow. Avoid duplicating a lesson in a new format. A heading change must not break a saved place. Existing assets and questions stay pinned to the effective revision.

A future Dynamics lesson could ask for a force prediction, a diagram, a worked calculation and an independent comparison. A source-based History lesson could use a claim, excerpt, reasoning and self-check without a slider or numeric grade. Neither requires implementing a second subject now. AI can propose typed segments for human review in a future authorised workflow. Reject unknown targets, missing conditions, unsupported claims and executable content. No live generation is needed.

Test success by asking students to explain why 10 m is tempting, calculate an unseen case, show where they would stop, return without help, and explain why tomorrow’s task appeared. A learner who can finish and confidently close the page has succeeded. Track unaided transfer separately from preference for the look of the page. Preserve the [moderated trial rules](../audits/physics-phase-7-5-beta-protocol.md).
