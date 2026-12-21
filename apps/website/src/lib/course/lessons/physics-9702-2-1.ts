// 2.1 Equations of motion, Cambridge 9702, exam years 2025–2027.
//
// Original draft written against the nine syllabus outcomes. Not yet checked
// by a Physics reviewer, so it is shown only while the local pilot is on.
// Raise `revision` with every content change.

import type { LessonRevision } from "./types";

const md = String.raw;

export const EQUATIONS_OF_MOTION: LessonRevision = {
  course: "cambridge/physics/9702/2025-2027",
  topicId: "2.1",
  revision: 1,
  review: { status: "unverified", note: "Draft. Awaiting a Physics reviewer." },
  opening:
    "A car drives forwards, stops, then starts to reverse. Its velocity–time graph dips below zero. Is the car still getting further from where it started?",
  sections: [
    {
      id: "quantities",
      blocks: [
        {
          kind: "text",
          id: "distance-and-displacement",
          md: md`**[Distance](glossary:distance)** is the whole length of the path you take. **[Displacement](glossary:displacement)** is your change in position: how far you end up from the start, and in which direction.

Distance travelled never goes down. Displacement can go up, come back down, reach zero or go negative.`,
        },
        {
          kind: "figure",
          figure: "journey",
          caption: "Walking 12 m out and 4 m back covers a distance of 16 m. The displacement is only 8 m, in the direction you set out.",
        },
        {
          kind: "text",
          md: md`Every other quantity here is one of these two, or a rate of change.

| Quantity | Definition | Unit |
|---|---|---|
| Distance | Total length of the path | $\text{m}$ |
| Displacement | Straight-line distance from a fixed point, in a stated direction | $\text{m}$ |
| Speed | Distance travelled per unit time | $\text{m s}^{-1}$ |
| Velocity | Rate of change of displacement | $\text{m s}^{-1}$ |
| Acceleration | Rate of change of velocity | $\text{m s}^{-2}$ |

Distance and speed are [scalars](glossary:scalar): they have size only. Displacement, velocity and acceleration are [vectors](glossary:vector): they need a direction too. Along a straight line, a plus or minus sign gives the direction. **Choose which way is positive before you start, and keep to it.**`,
        },
        {
          kind: "formula",
          tex: md`\begin{aligned} \text{average speed} &= \frac{d}{\Delta t} \\[8pt] \text{average velocity} &= \frac{\Delta s}{\Delta t} \\[8pt] a &= \frac{\Delta v}{\Delta t} \end{aligned}`,
          condition: md`Each gives an average over the time $\Delta t$. Here $d$ is distance, $s$ is displacement, $v$ is velocity, $a$ is acceleration and $\Delta$ means “change in”. The average is also the value at every instant only if that quantity stays constant.`,
        },
        {
          kind: "example",
          id: "average-velocity",
          title: "A walk that turns back",
          question: md`You walk 12 m forwards, then 4 m back. The whole walk takes 20 s. Find your average speed and your average velocity.`,
          steps: [
            {
              title: "Average speed uses distance",
              md: md`Distance $= 12 + 4 = 16\ \text{m}$

$$\begin{aligned} &\text{average speed} \\ &= \frac{16}{20} \\[4pt] &= 0.80\ \text{m s}^{-1} \end{aligned}$$`,
            },
            {
              title: "Average velocity uses displacement",
              md: md`Take forwards as positive. Displacement $= 12 - 4 = +8\ \text{m}$

$$\begin{aligned} &\text{average velocity} \\ &= \frac{+8}{20} \\[4pt] &= +0.40\ \text{m s}^{-1} \end{aligned}$$`,
            },
          ],
          answer: md`Average speed $0.80\ \text{m s}^{-1}$. Average velocity $0.40\ \text{m s}^{-1}$ forwards. They differ because you turned round.`,
        },
        {
          kind: "trap",
          id: "negative-acceleration",
          title: "A negative acceleration isn’t always slowing down",
          md: md`The sign shows direction. If velocity is $-3\ \text{m s}^{-1}$ and acceleration is $-2\ \text{m s}^{-2}$, both point the same way, so the object **speeds up** backwards. It slows down only when velocity and acceleration have opposite signs.`,
        },
      ],
      quick: {
        points: [
          md`**Distance** is path length. **Displacement** is change in position, with a direction.`,
          md`**Speed** is distance travelled per unit time. **Velocity** is the rate of change of displacement. Both use $\text{m s}^{-1}$.`,
          md`**Acceleration** is the rate of change of velocity: $a = \dfrac{\Delta v}{\Delta t}$, in $\text{m s}^{-2}$.`,
          md`Displacement, velocity and acceleration are vectors. Choose a positive direction first.`,
        ],
        trap: md`Negative acceleration doesn’t always mean slowing down. Compare its sign with the sign of the velocity.`,
        recall: {
          prompt: "You run one full lap of a 400 m track in 80 s. What are your average speed and average velocity?",
          answer: md`Average speed is $400 \div 80 = 5.0\ \text{m s}^{-1}$. You finish where you began, so your displacement is zero, and so is your average velocity.`,
        },
      },
    },
    {
      id: "motion-graphs",
      blocks: [
        {
          kind: "text",
          id: "gradient-and-area",
          md: md`Ask two things of any motion graph. What does its **[gradient](glossary:gradient)** tell me? What does the **area between the line and the time axis** tell me?

| Graph | Gradient gives | Area gives |
|---|---|---|
| Displacement–time | Velocity | – |
| Velocity–time | Acceleration | Displacement |
| Acceleration–time | – | Change in velocity |

Try both on one graph.`,
        },
        {
          kind: "motion-graph",
          graph: { start: 6, end: -2, duration: 4 },
          prediction: {
            intro: "An object moves forwards at 6 m s⁻¹. Its velocity changes steadily. After 4 s it is −2 m s⁻¹.",
            question: "What is its displacement after 4 s?",
            answer: 8,
            choices: [
              {
                value: -2,
                reply:
                  "−2 is the gradient, (−2 − 6) ÷ 4, which is the acceleration in m s⁻². Displacement is the area: 9 m forwards, then 1 m back.",
              },
              {
                value: 8,
                reply:
                  "The first 3 seconds add 9 m. In the final second the velocity is below zero, so the object comes back 1 m.",
              },
              {
                value: 9,
                reply:
                  "9 m is how far it gets in the first 3 seconds. In the final second the velocity is below zero, so it comes back 1 m.",
              },
              {
                value: 10,
                reply:
                  "10 m is the distance. In the final second the velocity is below zero, so the object is moving backwards. Displacement has a direction, so that metre counts as −1: 9 − 1 = 8.",
              },
            ],
            next: {
              end: 0,
              prompt: "Change the end velocity to 0. What happens to the displacement and the distance?",
              done: "Nothing is below the axis, so no part of the journey is backwards.",
            },
          },
        },
        {
          kind: "text",
          id: "reading-velocity-graphs",
          md: md`On a velocity–time graph, the line’s height tells you which way the object is moving, not where it is. Above the axis it moves forwards. Below the axis it moves backwards, so that area counts as **negative** displacement.

The same shape means different things on different graphs.

| Shape | Displacement–time | Velocity–time |
|---|---|---|
| Flat | At rest | Steady velocity, or at rest on the axis |
| Slopes up | Moving forwards | Positive acceleration |
| Slopes down | Moving backwards | Negative acceleration |
| Curve | Velocity is changing | Acceleration is changing |`,
        },
        {
          kind: "figure",
          id: "three-graphs",
          figure: "three-graphs",
          caption: md`One journey, drawn three ways. The gradient of each graph gives the value on the one below it. The shaded area, $16\ \text{m}$, is the final displacement.`,
        },
        {
          kind: "text",
          id: "distance-and-speed-graphs",
          md: md`**Distance–time and speed–time graphs** ignore direction, so neither goes below zero. The gradient of a distance–time graph is speed. The area under a speed–time graph is distance.

The object above never turns back, so its distance–time and speed–time graphs would look the same as the top two. If it did turn back, the distance–time line would keep rising, and the speed–time line would touch zero and rise again.`,
        },
        {
          kind: "trap",
          id: "area-with-signs",
          title: "Distance or displacement?",
          md: md`Count area above the axis as positive and area below it as negative. For **displacement**, add the areas with their signs. For **distance**, add their sizes. The two match only when the velocity is never negative.`,
        },
        {
          kind: "example",
          id: "starting-backwards",
          title: "Starting backwards",
          question: md`A trolley’s velocity changes uniformly from $-3\ \text{m s}^{-1}$ to $+6\ \text{m s}^{-1}$ in 6 s. Find its acceleration, its displacement and the distance it travels.`,
          graph: { start: -3, end: 6, duration: 6 },
          steps: [
            {
              title: "Gradient gives acceleration",
              md: md`$$\begin{aligned} a &= \frac{6 - (-3)}{6} \\[4pt] &= +1.5\ \text{m s}^{-2} \end{aligned}$$`,
            },
            {
              title: "Find when it stops",
              md: md`From $-3$ to $0$ at $1.5\ \text{m s}^{-2}$ takes $3 \div 1.5 = 2\ \text{s}$. It moves backwards for 2 s, then forwards for 4 s.`,
            },
            {
              title: "Find each area",
              md: md`Below the axis: $\tfrac{1}{2} \times 2 \times (-3) = -3\ \text{m}$

Above the axis: $\tfrac{1}{2} \times 4 \times 6 = +12\ \text{m}$`,
            },
            {
              title: "Combine them two ways",
              md: md`Displacement $= 12 - 3 = +9\ \text{m}$

Distance $= 12 + 3 = 15\ \text{m}$`,
            },
          ],
          answer: md`Acceleration $+1.5\ \text{m s}^{-2}$, displacement $+9\ \text{m}$, distance $15\ \text{m}$.`,
        },
        {
          kind: "text",
          id: "curved-lines",
          md: md`**If the velocity–time line is curved**, the area still gives the displacement and the gradient still gives the acceleration. Estimate the area by counting squares on the graph paper:

1. Work out what one square is worth. A square 1 s wide and $0.5\ \text{m s}^{-1}$ tall is worth $1 \times 0.5 = 0.5\ \text{m}$.
2. Count the whole squares. Add each part square that is half or more, and ignore the rest.
3. Multiply this total by the value of one square. Squares below the axis count as negative.`,
        },
        {
          kind: "figure",
          id: "secant-tangent",
          figure: "secant-tangent",
          caption: "The gradient of the line joining two points gives the average velocity between them. The gradient of the tangent gives the velocity at that instant.",
        },
        {
          kind: "text",
          id: "tangents",
          md: md`To find the velocity at one instant on a curved displacement–time graph:

1. Draw a tangent that just touches the curve at that time. Make it long.
2. Choose two points far apart **on the tangent**, not on the curve.
3. Divide the change in displacement by the change in time.

The solid tangent above passes through $(1.5\ \text{s}, 0)$ and $(4.0\ \text{s}, 7.5\ \text{m})$, so the velocity at 3 s is $7.5 \div 2.5 = 3.0\ \text{m s}^{-1}$.

A curved velocity–time graph works the same way. There, the tangent’s gradient is the acceleration at that instant.`,
        },
      ],
      quick: {
        points: [
          md`**Displacement–time:** gradient is velocity. Use a tangent for one instant, or join two points for an average.`,
          md`**Velocity–time:** gradient is acceleration. Area is displacement. A line sloping down has negative acceleration.`,
          md`Area below the time axis is negative displacement: the object is moving backwards.`,
          md`Distance adds the size of every area. Displacement adds them with their signs.`,
          md`**Acceleration–time:** area is the change in velocity.`,
          md`On a curve, use a tangent for the gradient and count squares for the area.`,
        ],
        trap: md`A flat line on a velocity–time graph means steady velocity. It means at rest only if it lies on the axis.`,
        recall: {
          prompt: md`Velocity falls steadily from $+4\ \text{m s}^{-1}$ to $-4\ \text{m s}^{-1}$ in 4 s. What are the displacement and the distance?`,
          answer: md`It turns round at 2 s. The areas are $+4\ \text{m}$ and $-4\ \text{m}$, so displacement is $0\ \text{m}$ and distance is $8\ \text{m}$.`,
        },
      },
    },
    {
      id: "equations",
      blocks: [
        {
          kind: "text",
          md: md`Five quantities describe motion with [constant acceleration](glossary:uniform-acceleration): displacement $s$, initial velocity $u$, final velocity $v$, acceleration $a$ and time $t$. Each equation links four of them.`,
        },
        {
          kind: "formula",
          tex: md`\begin{aligned} v &= u + at \\[4pt] s &= \tfrac{1}{2}(u + v)t \\[4pt] s &= ut + \tfrac{1}{2}at^2 \\[4pt] v^2 &= u^2 + 2as \end{aligned}`,
          condition: md`Only for constant acceleration in a straight line. Use one positive direction for $s$, $u$, $v$ and $a$.`,
        },
        {
          kind: "text",
          id: "choosing-an-equation",
          md: md`**Choosing one.** List $s$, $u$, $v$, $a$ and $t$. You need three known values to find a fourth. Use the equation that leaves out the quantity you don’t have and don’t want.

| Leaves out | Use |
|---|---|
| $s$ | $v = u + at$ |
| $a$ | $s = \tfrac{1}{2}(u + v)t$ |
| $v$ | $s = ut + \tfrac{1}{2}at^2$ |
| $t$ | $v^2 = u^2 + 2as$ |`,
        },
        {
          kind: "example",
          id: "converting-units",
          title: "Braking to a stop",
          question: md`A car travelling at $72\ \text{km h}^{-1}$ brakes with constant acceleration and stops in 40 m. Find its acceleration and the time it takes to stop.`,
          steps: [
            {
              title: "Convert, then list what you know",
              md: md`$$\begin{aligned} u &= \frac{72 \times 1000}{3600} \\[4pt] &= 20\ \text{m s}^{-1} \end{aligned}$$

Taking forwards as positive, $v = 0$ and $s = 40\ \text{m}$.`,
            },
            {
              title: "Time isn’t known, so leave it out",
              md: md`$$\begin{aligned} v^2 &= u^2 + 2as \\ 0 &= 20^2 + 2a(40) \\ a &= -5.0\ \text{m s}^{-2} \end{aligned}$$`,
            },
            {
              title: "Now find the time",
              md: md`$$\begin{aligned} t &= \frac{v - u}{a} \\[4pt] &= \frac{0 - 20}{-5.0} \\[4pt] &= 4.0\ \text{s} \end{aligned}$$`,
            },
            {
              title: "Check it makes sense",
              md: md`The average velocity is $10\ \text{m s}^{-1}$, and $10 \times 4.0 = 40\ \text{m}$. The minus sign means the acceleration points backwards, against the motion.`,
            },
          ],
          answer: md`Acceleration $5.0\ \text{m s}^{-2}$ backwards, or $-5.0\ \text{m s}^{-2}$ with forwards as positive. The car stops in $4.0\ \text{s}$.`,
        },
        {
          kind: "steps",
          id: "deriving-the-equations",
          title: "Where the equations come from",
          md: md`You may be asked to derive these. Start from the definitions of velocity and acceleration, and assume the acceleration is constant.`,
          steps: [
            {
              title: "Use the definition of acceleration",
              md: md`The velocity goes from $u$ to $v$ in time $t$. The acceleration $a$ is constant, so it equals the average.

$$\begin{aligned} a &= \frac{v - u}{t} \\[4pt] v &= u + at \end{aligned}$$`,
            },
            {
              title: "Use the definition of velocity",
              md: md`Average velocity is $\dfrac{s}{t}$, so $s$ is average velocity times $t$. The velocity changes steadily, so its average is halfway between $u$ and $v$.

$$s = \tfrac{1}{2}(u + v)t$$

This is also the area of the trapezium under a velocity–time graph.`,
            },
            {
              title: "Replace v",
              md: md`Put $v = u + at$ into the second equation.

$$\begin{aligned} s &= \tfrac{1}{2}(u + u + at)t \\ &= ut + \tfrac{1}{2}at^2 \end{aligned}$$`,
            },
            {
              title: "Replace t",
              md: md`Put $t = \dfrac{v - u}{a}$ into the second equation.

$$\begin{aligned} s &= \frac{(u + v)(v - u)}{2a} \\[4pt] v^2 &= u^2 + 2as \end{aligned}$$`,
            },
          ],
        },
        {
          kind: "figure",
          id: "area-split",
          figure: "area-split",
          caption: md`The third equation, from a graph. The displacement is the whole area: a rectangle, $ut$, for keeping the starting velocity, and a triangle, $\tfrac{1}{2} \times t \times at$, for speeding up. Together, $s = ut + \tfrac{1}{2}at^2$.`,
        },
        {
          kind: "trap",
          id: "constant-acceleration",
          title: "Check the acceleration is constant",
          md: md`A falling skydiver feels air resistance that grows with speed, so the acceleration keeps changing and these equations don’t apply. The gradient and the area of a velocity–time graph still work.`,
        },
      ],
      quick: {
        points: [
          md`$v = u + at$ (no $s$)`,
          md`$s = \tfrac{1}{2}(u + v)t$ (no $a$)`,
          md`$s = ut + \tfrac{1}{2}at^2$ (no $v$)`,
          md`$v^2 = u^2 + 2as$ (no $t$)`,
          md`**To derive them:** start from $a = \dfrac{v - u}{t}$ and $s = \tfrac{1}{2}(u + v)t$. Replace $v$ to get the third, and $t$ to get the fourth.`,
          md`**Condition:** constant acceleration in a straight line, with one positive direction for everything.`,
        ],
        trap: md`Convert units first. Divide $\text{km h}^{-1}$ by 3.6 to get $\text{m s}^{-1}$.`,
        recall: {
          prompt: md`A train speeds up from rest at $0.50\ \text{m s}^{-2}$ for 20 s. How far does it go?`,
          answer: md`$v$ is neither known nor wanted, so use $s = ut + \tfrac{1}{2}at^2 = 0 + \tfrac{1}{2}(0.50)(20)^2 = 100\ \text{m}$.`,
        },
      },
    },
    {
      id: "free-fall",
      blocks: [
        {
          kind: "text",
          md: md`In [free fall](glossary:free-fall), gravity is the only force on an object. Near the Earth’s surface the gravitational field is uniform, so without air resistance everything falls with the same acceleration, $g = 9.81\ \text{m s}^{-2}$ **downwards**, whatever its mass.

This acceleration is constant, so the equations of motion apply.`,
        },
        {
          kind: "example",
          id: "up-and-down",
          title: "Straight up and back",
          question: md`A ball is thrown vertically upwards at $12.0\ \text{m s}^{-1}$ and caught at the same height. Ignore air resistance. Find its greatest height and the time it is in the air.`,
          steps: [
            {
              title: "Choose upwards as positive",
              md: md`$u = +12.0\ \text{m s}^{-1}$ and $a = -9.81\ \text{m s}^{-2}$ for the whole flight, going up and coming down.`,
            },
            {
              title: "At the top, the velocity is zero",
              md: md`$$\begin{aligned} v^2 &= u^2 + 2as \\ 0 &= 12.0^2 - 2(9.81)s \\ s &= 7.34\ \text{m} \end{aligned}$$`,
            },
            {
              title: "When caught, the displacement is zero",
              md: md`$$\begin{aligned} 0 &= 12.0t - \tfrac{1}{2}(9.81)t^2 \\ t &= \frac{2 \times 12.0}{9.81} \\[4pt] &= 2.45\ \text{s} \end{aligned}$$

The other solution, $t = 0$, is the throw itself.`,
            },
            {
              title: "Check it makes sense",
              md: md`Going up takes $12.0 \div 9.81 = 1.223\ \text{s}$. That’s half of $2.446\ \text{s}$, the total before rounding, as it should be when the ball returns to the same height.`,
            },
          ],
          answer: md`Greatest height $7.34\ \text{m}$ above the throw. Time in the air $2.45\ \text{s}$.`,
        },
        {
          kind: "trap",
          id: "top-of-the-flight",
          title: "The acceleration isn’t zero at the top",
          md: md`At its highest point the ball’s **velocity** is zero for an instant. Its **acceleration** is still $9.81\ \text{m s}^{-2}$ downwards. If it weren’t, the ball would hang there.`,
        },
        {
          kind: "text",
          md: md`**Measuring $g$ with a falling ball.** Switching off the electromagnet releases the ball and starts an electronic timer. The ball opens the trapdoor, which stops the timer. A fall this short is over too quickly to time well by hand.`,
        },
        {
          kind: "figure",
          figure: "free-fall-apparatus",
          caption: md`Measure $h$ from the bottom of the ball to the trapdoor, because that is how far the ball falls.`,
        },
        {
          kind: "steps",
          id: "finding-g",
          title: "Method and analysis",
          steps: [
            {
              title: "Measure",
              md: md`Measure the height $h$ with a vertical rule, reading it at eye level. Drop the ball several times from the same height and find the mean time $t$.`,
            },
            { title: "Repeat", md: md`Do this for at least six heights, spread as widely as you can.` },
            {
              title: "Plot a straight line",
              md: md`The ball starts from rest, so $h = \tfrac{1}{2}gt^2$. Plot $h$ against $t^2$. The points should lie close to a straight line through the origin. Draw the line of best fit.`,
            },
            {
              title: "Use the gradient",
              md: md`The gradient is $\tfrac{1}{2}g$, so $g = 2 \times \text{gradient}$. If every height is wrong by the same amount, the whole line moves up or down but its gradient stays the same.`,
            },
          ],
        },
        {
          kind: "example",
          id: "sample-readings",
          title: "Using sample readings",
          question: md`These readings are made up for practice. The line of best fit on a graph of $h$ against $t^2$ passes through $(0.090, 0.440)$ and $(0.280, 1.375)$. Find $g$.

| *h* / m | *t* / s | *t*² / s² |
|---|---|---|
| 0.400 | 0.286 | 0.0818 |
| 0.600 | 0.351 | 0.123 |
| 0.800 | 0.403 | 0.162 |
| 1.000 | 0.452 | 0.204 |
| 1.200 | 0.494 | 0.244 |
| 1.400 | 0.534 | 0.285 |`,
          steps: [
            {
              title: "Find the gradient",
              md: md`$$\begin{aligned} &\text{gradient} \\ &= \frac{1.375 - 0.440}{0.280 - 0.090} \\[4pt] &= 4.92\ \text{m s}^{-2} \end{aligned}$$

Use two points far apart **on the line**, not two rows from the table. The line averages out the errors in single readings.`,
            },
            { title: "Double it", md: md`$$\begin{aligned} g &= 2 \times 4.92 \\ &= 9.84\ \text{m s}^{-2} \end{aligned}$$` },
          ],
          answer: md`$g = 9.84\ \text{m s}^{-2}$, close to $9.81\ \text{m s}^{-2}$.`,
        },
        {
          kind: "trap",
          id: "late-release",
          title: "What if the magnet lets go late?",
          md: md`The timer starts before the ball moves, so every time is slightly too long. Working out $g = 2h/t^2$ from one drop then gives a value that is **too small**. If the timer starts late instead, every time is too short and $g$ comes out too large. Use only just enough current to hold the ball, so that it lets go quickly. A small, dense ball also keeps air resistance low.`,
        },
      ],
      quick: {
        points: [
          md`Near the Earth’s surface, without air resistance, every object falls with $g = 9.81\ \text{m s}^{-2}$ downwards. Use the constant-acceleration equations.`,
          md`Thrown up and caught at the same height: the time up equals the time down.`,
          md`**Measuring $g$:** time a dropped ball over several heights. $h = \tfrac{1}{2}gt^2$, so plot $h$ against $t^2$. For the best-fit line, $g = 2 \times \text{gradient}$.`,
          md`Measure $h$ from the bottom of the ball. Repeat each time and use the mean.`,
        ],
        trap: md`At the top of the flight the velocity is zero, but the acceleration is still $9.81\ \text{m s}^{-2}$ downwards.`,
        recall: {
          prompt: md`Why might a falling-ball experiment give a value of $g$ that is too small?`,
          answer: md`If the electromagnet releases the ball late, every measured time is too long. Since $g = 2h/t^2$, a longer time gives a smaller $g$. Air resistance also makes the fall take longer.`,
        },
      },
    },
    {
      id: "projectiles",
      blocks: [
        {
          kind: "text",
          id: "separate-directions",
          md: md`Roll a ball off a table and it moves sideways and falls at the same time. Treat these as **two separate motions that share the same time**. The equations of motion work along each direction by itself.

| Compare | Horizontal | Vertical |
|---|---|---|
| Force (no air resistance) | None | Weight |
| Acceleration | $0$ | $9.81\ \text{m s}^{-2}$ down |
| Velocity | Constant | Changes steadily |
| Use | $x = u_x t$ | The four equations of motion |`,
        },
        {
          kind: "figure",
          figure: "projectile",
          caption: "The ball’s position at equal time intervals. Each step across is the same. Each step down is bigger than the last. Steady velocity one way and constant acceleration at right angles to it always give this curve, a parabola.",
        },
        {
          kind: "example",
          id: "off-the-table",
          title: "Off the edge of a table",
          question: md`A ball rolls off a table 0.80 m high at $1.5\ \text{m s}^{-1}$. Ignore air resistance. Where does it land, and what is its velocity as it lands?`,
          steps: [
            {
              title: "Vertical motion gives the time",
              md: md`Take down as positive. It leaves horizontally, so $u_y = 0$.

$$\begin{aligned} 0.80 &= \tfrac{1}{2}(9.81)t^2 \\ t &= 0.404\ \text{s} \end{aligned}$$`,
            },
            {
              title: "Horizontal motion gives the distance",
              md: md`$$\begin{aligned} x &= u_x t \\ &= 1.5 \times 0.404 \\ &= 0.61\ \text{m} \end{aligned}$$`,
            },
            {
              title: "Combine the two velocities",
              md: md`Down: $v_y = 9.81 \times 0.404 = 3.96\ \text{m s}^{-1}$

Across: still $1.5\ \text{m s}^{-1}$

$$\begin{aligned} v &= \sqrt{1.5^2 + 3.96^2} \\ &= 4.2\ \text{m s}^{-1} \\[6pt] \tan\theta &= \frac{3.96}{1.5} \\[4pt] \theta &= 69^\circ \end{aligned}$$`,
            },
          ],
          answer: md`It lands $0.61\ \text{m}$ horizontally from the table’s edge, moving at $4.2\ \text{m s}^{-1}$, $69^\circ$ below the horizontal.`,
        },
        {
          kind: "trap",
          id: "time-to-fall",
          title: "Faster sideways doesn’t mean longer in the air",
          md: md`The time to fall depends only on the vertical motion. Two balls leaving the same table horizontally at different speeds land at the same moment. The faster one lands further away.`,
        },
        {
          kind: "text",
          id: "launched-at-an-angle",
          md: md`**Launched at an angle?** Split the starting velocity first. At speed $u$ and angle $\theta$ above the horizontal, $u_x = u\cos\theta$ and $u_y = u\sin\theta$.

$u_y$ points **up** and $g$ points **down**, so they need opposite signs. With up as positive, $a = -9.81\ \text{m s}^{-2}$. Then treat the two directions separately, as before.

At the highest point only the vertical velocity is zero. The ball is still moving sideways at $u_x$, and its acceleration is still $g$ downwards.`,
        },
        {
          kind: "figure",
          figure: "launch",
          caption: md`The path when a ball lands at the height it was launched from. It is symmetrical, so rising and falling take the same time. The two sideways arrows are the same length, because that velocity never changes.`,
        },
        {
          kind: "example",
          id: "kicked-at-an-angle",
          title: "A ball kicked at an angle",
          question: md`A ball is kicked from level ground at $20.0\ \text{m s}^{-1}$, at $40.0^\circ$ above the horizontal. Ignore air resistance. Find its greatest height, its time in the air and how far away it lands.`,
          steps: [
            {
              title: "Split the starting velocity",
              md: md`Across: $u_x = 20.0\cos 40.0^\circ = 15.321\ \text{m s}^{-1}$

Up: $u_y = 20.0\sin 40.0^\circ = 12.856\ \text{m s}^{-1}$

Keep extra figures until the end.`,
            },
            {
              title: "Vertical motion gives the greatest height",
              md: md`Take up as positive. At the top $v_y = 0$.

$$\begin{aligned} 0 &= 12.856^2 - 2(9.81)s \\ s &= 8.42\ \text{m} \end{aligned}$$`,
            },
            {
              title: "Vertical motion gives the time",
              md: md`It lands at the height it started from, so its vertical displacement is zero.

$$\begin{aligned} 0 &= 12.856t - \tfrac{1}{2}(9.81)t^2 \\ t &= \frac{2 \times 12.856}{9.81} \\[4pt] &= 2.621\ \text{s} \end{aligned}$$`,
            },
            {
              title: "Horizontal motion gives the distance",
              md: md`$$\begin{aligned} x &= u_x t \\ &= 15.321 \times 2.621 \\ &= 40.2\ \text{m} \end{aligned}$$`,
            },
            {
              title: "Check it makes sense",
              md: md`Rising takes $12.856 \div 9.81 = 1.31\ \text{s}$, half of the $2.62\ \text{s}$ in the air.`,
            },
          ],
          answer: md`Greatest height $8.42\ \text{m}$, time in the air $2.62\ \text{s}$, and it lands $40.2\ \text{m}$ away.`,
        },
      ],
      quick: {
        points: [
          md`Split the motion into horizontal and vertical. They share only the time $t$.`,
          md`**Horizontal:** constant velocity, $x = u_x t$.`,
          md`**Vertical:** constant acceleration $g$ downwards. Use the equations of motion.`,
          md`At an angle $\theta$ above the horizontal: $u_x = u\cos\theta$ and $u_y = u\sin\theta$ upwards.`,
          md`This holds only when air resistance can be ignored.`,
        ],
        trap: md`Never put $g$ into the horizontal motion, or the sideways speed into the vertical one.`,
        recall: {
          prompt: "One ball is dropped. Another is thrown horizontally from the same height at the same moment. Which lands first, without air resistance?",
          answer: md`They land together. Both start with zero vertical velocity and have the same downward acceleration over the same height.`,
        },
      },
    },
  ],
};
