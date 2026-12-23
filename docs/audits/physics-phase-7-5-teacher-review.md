# Physics 9702 Phase 7.5 · teacher review

A record of what a qualified Physics reviewer has checked, and what they decided. Engineering work adds questions here. Only the reviewer adds answers.

**Corrections of 22 December 2026, after the [independent audit](https://github.com/Vasumitra-Gajbhiye/Ralevel-Website/pull/72) (`docs/audits/physics-phase-7-5-independent-audit.md` on that pull request).** Engineering corrections only. No reviewer's answer was added or changed, and every signature box is still empty.

| This record said | Correction |
|---|---|
| drone is "kept back" (numbers table) | It is ordinary practice. The shuttle question replaced it as the one kept back for 2.1.3, as row "A10, phase 7.5.3a" already said. The table is corrected below |
| g-gradient is read from a graph (question 5) | It is not. The question states the gradient, 4.85 m s⁻², in words. It tests the factor of two in h = ½gt², with no reading uncertainty. Only tangent-car and ramp-trolley show a graph. Question 5 is corrected below |
| Revision 1 "can be withdrawn" by itself (question 7) | It cannot. The site's only control hides what students are given now, which is revision 2, and every earlier version with it. Hiding "revision 1" would take the whole question away from students. Question 7 is corrected below |
| The marker accepts "the exact value or a correct rounding of it" | It also accepted a few wrong values: 5.000000004 for 5, and 17.32050807 and 17.32050809 for 10√3. The allowance for computer arithmetic was a thousand times too wide. It is now one part in 10¹², and those are marked wrong |
| Nothing about very long answers | A number of more than ten significant figures is now not marked. The student is told "Give no more than 10 significant figures" before it is sent, and no attempt is used. This is a limit of the arithmetic, not a teaching rule, and it is the reviewer's to change (question 3) |

Two replies were added without changing any mark: a unit typed in capitals ("M/S") is still accepted and now adds "Write the unit as m s⁻¹", and the right value rounded to too few figures is still wrong and now says "You rounded too far". Whether either should change a mark is the reviewer's decision.

All 22 numerical answers and all 29 keys were worked again by hand from each question's wording, by the engineer making these corrections, and written into `answer-table.test.ts` as plain decimals and letters. They agree with the bank. **That is not a teacher's review** and signs nothing here.

**Status on 22 December 2026: no review has taken place.** No section, question, tolerance or explanation in the 2.1 pilot has been checked by a qualified reviewer. Nothing below is an approval. The preflight repeats this on every run: "5 of 5 sections" and "51 of 51 questions are unreviewed drafts. Fine for internal QA. Not for students."

The pilot now shows **revision 2** of four lesson sections, and one new question. Both were written in phase 7.5.3 to answer the audit, by the same process as the first drafts. They are drafts too. Revision 1 is kept and can be restored.

## Additions of 23 December 2026

After the [student experience audit](physics-student-experience-audit.md). Engineering additions only. **No reviewer has read any of this**, and the versions below replace the ones named above as what the pilot shows.

| What | Version now served | What changed |
|---|---|---|
| Describing motion, Motion graphs, Equations, Free fall | Revision 3 | Divided into parts. Asks before it tells. Each question sits beside the idea it checks |
| Motion in two directions | Revision 2 (its own second version) | The same |
| Question p21-train-sign | Revision 2 | The prompt now says the acceleration is constant for 2 s. The replies reasoned about later velocities without that being given |
| Smaller steps, two of them | Revision 1, new | One easy choice, offered after two misses on the sign of an acceleration or on signed areas. Never marked or saved |

A smaller step is not a question or a section, so it has no review page. Its approval is recorded in the code, beside its text, by whoever records this review. The student gate stays blocked until then.

Questions for the reviewer:

1. **Order.** Revision 3 puts the area under a velocity–time graph before the gradient. Is that the right order for a first reading?
2. **"Think first" prompts.** They are not marked, and the answer is one tap away. Is each answer correct and complete enough to compare with?
3. **The train question.** Is "for the next 2 s its acceleration is constant" the right repair, and are replies a and b now correct?
4. **Smaller step on signs.** "The arrows point opposite ways, so it slows down. That is true whichever direction you call positive." Is that right and clear for motion in a straight line?
5. **Smaller step on areas.** "That area takes away from the displacement, but still adds to the distance." Is that right, and is each wrong choice a mistake a student would really make?
6. **One table of equations.** The four equations now appear once, as a table of what each leaves out. Is anything lost by removing the separate list?

## Rules for this record

- An entry counts as reviewed only when a named, qualified person has made it themselves, with the date and the exact revision they looked at.
- The author of a piece of content does not review it. AI-drafted content is never reviewed by an AI.
- Approval inside the site (the staff review pages) is the record of approval. This document explains the decisions. It does not replace them.
- An engineer's or an AI's opinion on the physics is a question for the reviewer, and is written as one.

## Reviewer

| Name | Qualification | Reviewed on | Scope |
|---|---|---|---|
| Not yet appointed | | | |

## Waiting for a reviewer

Added by phase. Nothing here is decided.

| From | Question | Decision | By, date, revision |
|---|---|---|---|
| A01, phase 7.5.2 | For each numerical question, which roundings of the exact answer should be accepted, and where is a range justified by measurement rather than arithmetic? The proposal and its seven questions are in "Proposed marking policy" below | Waiting | |
| A02, phase 7.5.3 | Are the five lesson sections and 51 questions correct, in scope for the 2025–2027 syllabus, and marked correctly? | Waiting | |
| A09, phase 7.5.3 | Do the "derive" and "describe an experiment" objectives need a written answer before the choices are shown? Revision 2 drafts three tasks to do on paper. See "Revision 2" below | Waiting | |
| A18, phase 7.5.3 | Are the opening reversal question and the free-fall apex explanation stated with the right limits? Revision 2 rewrites both. See "Revision 2" below | Waiting | |
| A10, phase 7.5.3a | 2.1.2 had no quick revision statement about sketching a motion as a graph. Revision 2 drafts one: "To sketch a motion: label each axis with its quantity and unit, then mark where the object is at rest and where it reverses." Is that what a student should recall? | Waiting | |
| A10, phase 7.5.3a | The question kept back for 2.1.3 (drone) was the lesson's question (robot) with the graph mirrored and new numbers. A new one, the shuttle, is drafted in its place, and the drone is ordinary practice. Is the shuttle a fair later-day check? | Waiting | |
| A10, phase 7.5.3a | 2.1.5 and 2.1.3 share one worked example. Does one example serve both points, or does 2.1.5 need its own? If it serves both, record the reason on the section's review page | Waiting | |
| A10, phase 7.5.3a | Who is the reviewer? The site counts any head or admin who didn't write a version. It can't tell whether they teach Physics | Waiting on the owner | |

## Proposed marking policy for typed numbers (not signed)

**Status: an engineering proposal, built in phase 7.5.2 so the site stops marking wrong answers right. No reviewer has seen or agreed it.** The rule below is what the code now does for revision 2 of all 22 typed-number questions. A reviewer may change any part of it. Their signature goes in the table at the end of this section, and nowhere else.

### The rule as built

Every typed-number question says how it is marked. There are two kinds.

**Worked out exactly.** For an answer calculated from the numbers in the question.

1. The exact value is right however it is written: 5, 5.0, 5.00 and 5e0 are the same answer.
2. A rounded value is right when it is the exact value correctly rounded at the place of the last digit the student wrote, and it keeps at least the number of significant figures the question asks for (two, where the question doesn't say). So for 17.3205: 17, 17.3 and 17.32 are right. 17.66, 17.4 and 18 are wrong.
3. At an exact tie both neighbours are right. For 20.25, both 20.2 and 20.3 are accepted.
4. A zero written after a decimal point is a claim about precision. For 20.25, 20.0 is wrong. The trailing zeros of a whole number are not treated as a claim: if the exact answer were 902, then 900 would be right, as its rounding to two figures.
5. The answer is judged in the unit the student chose. 0.90 km for 900 m is right. The right number with the wrong kind of unit is wrong, with a reply about the unit.
6. Fewer significant figures than the question asks for is not marked at all. The student is told how many to give, keeps their answer and loses nothing.
7. A value that is merely close is wrong. There is no percentage or blanket range anywhere.

**Read from a graph.** For an answer that depends on reading a scale. The question carries its own range in the answer's unit, and a written reason for that range, shown to staff in the editor. No question uses this yet.

Revision 1 of each question keeps its old "right within a range" rule, so a set saved before the change reads as it did and no past score changes. New sets, lesson questions and later-day checks only ever ask revision 2. Whether revision 1 should be withdrawn outright is question 7.

### What revision 2 of each question accepts

"Accepts" lists the roundings to one to five significant figures that are marked right. The old range is what revision 1 accepted either side of the answer.

| Question | Syllabus point | Exact answer | Figures asked for | Accepts | Old range | Used |
|---|---|---|---|---|---|---|
| cyclist | 2.1.1 | 5 m/s | 2 (default) | 5 | ±0.05 | practice |
| lift | 2.1.1 | −0.5 m/s | 2 (default) | −0.5 | ±0.005 | kept back |
| skateboarder | 2.1.1 | −2 m/s² | 2 (default) | −2 | ±0.02 | practice |
| cable-car | 2.1.3, 2.1.2 | 23 m | 2 (default) | 23 | ±0.05 | practice |
| drone | 2.1.3, 2.1.2 | −6 m | 2 (default) | −6 | ±0.05 | practice *(corrected 22 Dec: was "kept back")* |
| ball-slope | 2.1.3, 2.1.2 | 15 m | 2 (default) | 15 | ±0.05 | practice |
| sledge | 2.1.5, 2.1.2 | −1.5 m/s² | 2 (default) | −1.5 | ±0.02 | practice |
| tangent-car | 2.1.4 | 8 m/s | 2 (default) | 8 | ±0.05 | practice |
| lorry | 2.1.5, 2.1.2 | −2 m/s² | 2 (default) | −2 | ±0.02 | kept back |
| ramp-trolley | 2.1.4 | −6 m/s | 2 (default) | −6 | ±0.05 | kept back |
| overtake | 2.1.7 | 2 m/s² | 2 (default) | 2 | ±0.02 | in the lesson |
| cyclist-brakes | 2.1.7 | 20.25 m | 2 | 20, 20.2, 20.3, 20.25 | ±0.3 | kept back |
| bus-stop | 2.1.7 | −5 m/s² | 2 (default) | −5 | ±0.05 | practice |
| train-distance | 2.1.7 | 900 m | 2 (default) | 900 | ±5 | practice |
| van-slows | 2.1.7 | 2.5 m/s² | 2 (default) | 2.5 | ±0.03 | kept back |
| stone-later | 2.1.7 | −4.62 m/s | 2 | −4.6, −4.62 | ±0.05 | practice |
| return-time | 2.1.7 | 14.715 m/s | 3 | 14.7, 14.71, 14.72, 14.715 | ±0.05 | kept back |
| g-gradient | 2.1.8 | 9.7 m/s² | 2 (default) | 9.7 | ±0.02 | practice |
| bench | 2.1.9, 2.1.7 | 1.00964 m | 3 | 1.01, 1.010, 1.0096 | ±0.005 | practice |
| cliff | 2.1.9, 2.1.7 | 44.145 m | 2 | 44, 44.1, 44.14, 44.15, 44.145 | ±0.3 | kept back |
| kicked-ball | 2.1.9 | 17.3205 m/s | 2 | 17, 17.3, 17.32, 17.321 | ±0.35 | in the lesson |
| football | 2.1.9 | 15.0256 m/s | 2 | 15, 15.0, 15.03, 15.026 | ±0.2 | kept back |

### Questions for the reviewer

1. **Is nearest rounding at the student's own precision the right rule?** The audit's table assumed so. Cambridge mark schemes sometimes accept a truncated value or a stated range instead.
2. **Ties.** For 20.25 m the site accepts both 20.2 and 20.3, and for 14.715 both 14.71 and 14.72. Should only "round half up" be right?
3. **Too many figures.** 17.320508 is accepted for a question whose data has two figures. Should an answer with more figures than the data supports be marked right, marked wrong, or marked right with a note?
4. **The value of g, and rounding part-way.** Every answer uses g = 9.81 m s⁻². A student who uses 9.8 or 10, or who rounds an intermediate value, can reach a different last digit. For example, the cliff answer is 44.145 m with 9.81 and 44.1 m with 9.8, so 44.10 is marked wrong. Which values of g should each question accept, and should the question state the value to use?
5. **Answers read from a graph.** tangent-car and ramp-trolley are currently "worked out exactly" because their tangents pass through stated grid points. Should either be marked as a reading, and with what range and why? *(Corrected 22 December: g-gradient was listed here. It shows no graph. Its gradient is stated as a number, so there is nothing to read.)*
6. **A near miss gets the general reply.** 17.66 for 17.32 is told "Not quite" with the method and the answer. Should a value that is close but wrongly rounded get its own reply?
7. **Revision 1.** It is kept so a set saved before the change can be finished as it began. *(Corrected 22 December: this said revision 1 "can also be withdrawn". The site has no control that withdraws revision 1 alone. Hiding a question withdraws revision 2, which is what students get, together with revision 1.)* A new set, a lesson question and a later-day check can only ever be given revision 2, and that is tested. Revision 1 can only be met by finishing a set that was saved before the change, and the rehearsal check page and the preflight now both name any such answer. No student has used the pilot, so no such set exists outside testing. The question for the reviewer is therefore narrower: is it acceptable that a set begun under the old rule, if one ever exists, is finished under it and counted apart? If not, a way to retire one version would have to be built and approved first.

### Options for each question, prepared for the reviewer

These are options, not recommendations from a teacher. The engineering default is what the site does today.

| Question | Options | What the site does today |
|---|---|---|
| 1 Nearest rounding | (a) nearest rounding at the student's own precision; (b) also accept a truncated value; (c) a stated range for each question | (a) |
| 2 Ties | (a) both neighbours; (b) round half up only; (c) round half to even only | (a) |
| 3 Extra figures | (a) right; (b) right with a note about precision; (c) wrong beyond the data's figures plus one. In every case more than ten figures is refused before marking | (a) |
| 4 Value of g | (a) only 9.81, stated in the question; (b) accept 9.8 and 9.81; (c) accept 9.8, 9.81 and 10 where the question does not state it | (a): each question that uses g states 9.81 |
| 5 Graph readings | (a) exact, since the tangents pass through grid points; (b) a range set from the graph's scale before any response is seen, with the reason recorded | (a) |
| 6 Near miss | (a) the general reply; (b) its own reply naming the rounding. A value rounded too far already has one | (a) |
| 7 Revision 1 | (a) leave as it is: old sets finish under the old rule and are counted apart; (b) build and approve a way to retire one version before any student is invited | (a) |

| Marking policy agreed by | Qualification | Date | Revision of each question it applies to | Changes asked for |
|---|---|---|---|---|
| Not signed | | | | |

## Revision 2 of the lesson, and the new question (not reviewed)

**Proposed on 22 December 2026, and not in the site: a separate worked example for 2.1.5.** The audit preferred a gradient example of its own over reusing the area example from 2.1.3. This is a draft for the reviewer to accept, change or reject. It is not in the lesson, no student can see it, and adding it would make revision 3 of the "Motion graphs" section, which would then need its own review.

> *A tram's velocity is plotted against time. The line goes from (0 s, 2 m s⁻¹) to (4 s, 10 m s⁻¹), then from (4 s, 10 m s⁻¹) to (9 s, 0 m s⁻¹).*
> *Step 1. Acceleration is the gradient of a velocity–time graph: the change in velocity divided by the time it took.*
> *Step 2. First part: (10 − 2) ÷ (4 − 0) = +2.0 m s⁻². The tram gets faster.*
> *Step 3. Second part: (0 − 10) ÷ (9 − 4) = −2.0 m s⁻². The line slopes down, so the acceleration is negative. The tram is still moving forwards: its velocity is positive the whole time.*
> *Step 4. Compare with a displacement–time graph, where the gradient is velocity. The same sloping line would there mean a steady velocity and no acceleration at all. Always read the axis label before reading a gradient.*

Why it is separate: it uses its own numbers, asks for no area, has a part where the acceleration is negative while the velocity is positive (the mix-up in 2.1.1), and ends on the difference between the two kinds of graph, which is what 2.1.4 and 2.1.5 together need. Worked values: +2.0 and −2.0 m s⁻².

**Also proposed, not in the site: wording for 2.1.8.** The audit asked for these distinctions to be exact. They are for the reviewer to check against the revision 2 text.

- A timer started by hand **after** the ball leaves gives a time that is too short, so g = 2h ÷ t² comes out too large. A ball released **after** the timer starts gives a time that is too long, so g comes out too small.
- A delay that is the same on every drop does more than shift the points: h against t² is then no longer a straight line through the origin.
- A height that is too large by the same amount on every drop moves the line up without changing its gradient, **only if the line is fitted with its intercept free**. A line forced through the origin would give the wrong gradient.

**Status: drafts, written in phase 7.5.3b. No reviewer has read them.** Each section's review page shows revision 2 beside revision 1, with what changed marked.

| Where | What revision 2 does | Finding |
|---|---|---|
| Opening question | Asks whether the reversing car is getting nearer to its start or further from it, and whether it could end up behind | A18 |
| Motion graphs, reading velocity–time graphs | Says a negative velocity doesn't show which side of the start the object is on. A table sets −2 m s⁻¹ at +6 m beside −2 m s⁻¹ at −6 m | A18 |
| Motion graphs, new task | Sketch velocity–time and displacement–time graphs for a ball rolled up a ramp, caught and held. Label the axes, the rest and the reversal | A09, 2.1.2 |
| Motion graphs, quick revision | Two new statements: velocity against position, and how to sketch a motion | A10, A18 |
| Equations, the derivation | Asks the student to derive first. The step that removes t says it divides by a. A new step covers a = 0 | A09, 2.1.6 |
| Free fall, the highest point | The acceleration is still g because the weight still acts. "It would hang there" is replaced by "only if its acceleration were zero and stayed zero" | A18 |
| Free fall, measuring g | Asks the student to describe the experiment first. Timing and the definition of h moved into the hidden steps. A new step judges an error that repeats | A09, 2.1.8 |
| Question p21-shuttle | A velocity–time graph with a flat part below the axis. Asks which statement about that part is right. Kept back for a later day | A10, 2.1.3 |

### Questions for the reviewer

1. **The two-positions example.** The car "begins to reverse at a steady 2 m s⁻¹" from 8 m in front of its start. It skips the moment of turning round. Is that simplification acceptable here, or does it invite the idea that velocity can change at once?
2. **The top of the flight.** Is "the ball would stay at the top only if its acceleration were zero and stayed zero" correct and clear at this level? Is naming the weight right before forces are taught in topic 3?
3. **The sketching task.** The ball is caught at 4 s, so its velocity goes from −3 m s⁻¹ to zero at once on the sketch. Should the task say the catch is treated as instant? Should it also ask for the acceleration–time graph, since 2.1.2 names all five quantities?
4. **The derivation.** Is multiplying v − u = at by v + u = 2s/t a derivation Cambridge would credit, and worth showing? Should the a = 0 case be in the notes at all at this level?
5. **The experiment.** The drawing still marks h from the bottom of the ball, so the task asks "which distance, and why". Is that enough, or should the drawing lose its label? Is "an error that repeats on every drop" the right way to say systematic error before the term is taught? The claim that a late release makes g "come out too small" is argued for one drop. On the graph the points no longer lie exactly on a line through the origin. Is the short version acceptable?
6. **The self-checks.** Are four or five lines the right things for a student to check their own writing against? Would you mark a student's answer by them?
7. **The shuttle.** Is "passes its starting point at 8 s" the best answer, and is each wrong choice a mistake a student would really make? Two wrong choices are filed under the same mix-up (reading a velocity–time graph as position). Is that right for the second, "gets further from its start the whole time"?
8. **What was not rechecked.** The plan asks for a second look at how far the lesson goes with angles in projectiles, the shared time between the two directions, where "ignore air resistance" is stated, the language of uncertainty, the scales on each graph, and the table that stands in for each graph. None of these was changed, and none can be judged by engineering. Please look at each.

**Two unseen written tasks.** The audit asks for a teacher to score two written tasks the student hasn't met, separately from the multiple-choice results. That needs a teacher and students. It is planned in the [beta protocol](physics-phase-7-5-beta-protocol.md) and has not happened.

## How the review is carried out

From the plan, section 7.5.3 item 2. Written for the reviewer. Nothing here has been done yet.

1. Work from the Cambridge 9702 syllabus for 2025 to 2027, section 2.1, and the update notice the [audit](physics-phase-7-audit.md) links.
2. **Solve each of the 51 questions without looking at its key.** Then compare with the stored answer: units, signs, whether each wrong choice is a mistake a student would really make, the conditions stated, other valid methods, and the worked values.
3. Read each of the five sections as a student would on a phone. Check the graphs, the table that stands in for each graph, and the glossary terms.
4. For each item, decide on its review page: approve, or send back with a reason. The site records your account, the time and the exact revision.
5. Record here the source you checked against, your reason where you changed something, and the active minutes you spent. The site adds up time on its own, but only you know what was active.

What the site's words mean:

| The site says | It means | It does not mean |
|---|---|---|
| Written | Every part a point needs exists as a draft | Anyone has read it |
| Reviewed | Every part was approved, or separately checked, by an account that didn't write that version | That the account belongs to a teacher |
| Pilot ready | Reviewed, with nothing being edited, hidden or reported | That students have used it |
| "Record my own check" | A second person confirms the exact version students get, when its writer approved it | A second opinion on an older version. A new edit needs a new check |
| "Counted twice" | A question looks like another, or an example or statement was already counted for an earlier point | That it is wrong. A reviewer who wrote neither can record why both should count |

A check made by the site itself (a validation that ran, a run ID, an AI draft's own notes) is never a review.

| Section or question | Revision | Decision | Source checked against | Reason | Active minutes | By, date |
|---|---|---|---|---|---|---|
| None reviewed | | | | | | |

## How to review with the rehearsal

The [rehearsal guide](../plans/physics-phase-7-5-rehearsal.md) starts the pilot on one computer with a fixed set of records. The reviewer needs a staff account in that database to use the review pages, which needs a real sign-in with a team test account. That is not set up yet and needs the owner.
