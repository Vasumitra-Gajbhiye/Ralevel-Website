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
    "A car drives forwards, stops, then reverses. Its velocity–time graph dips below zero. Is the car still getting further from where it started?",
  sections: [
    {
      id: "quantities",
      blocks: [
        {
          kind: "text",
          md: md`**[Distance](glossary:distance)** is the whole length of the path you take. **[Displacement](glossary:displacement)** is your change in position: how far you end up from the start, and in which direction.

Distance travelled can only go up. Displacement can go up, come back down, reach zero or go negative.`,
        },
        {
          kind: "figure",
          id: "journey",
          caption: "Walking 12 m out and 4 m back covers a distance of 16 m. The displacement is only 8 m from the start.",
        },
        {
          kind: "text",
          md: md`Every other quantity here is one of these two, or a rate of change.

| Quantity | Definition | Unit |
|---|---|---|
| Distance | Total length of the path | $\text{m}$ |
| Displacement | Change in position, with its direction | $\text{m}$ |
| Speed | Rate of change of distance | $\text{m s}^{-1}$ |
| Velocity | Rate of change of displacement | $\text{m s}^{-1}$ |
| Acceleration | Rate of change of velocity | $\text{m s}^{-2}$ |

Distance and speed are [scalars](glossary:scalar): they have size only. Displacement, velocity and acceleration are [vectors](glossary:vector): they need a direction too. Along a straight line, a plus or minus sign gives the direction. **Choose which way is positive before you start, and keep to it.**`,
        },
        {
          kind: "formula",
          tex: md`\text{average velocity} = \frac{\Delta s}{\Delta t} \qquad a = \frac{\Delta v}{\Delta t}`,
          condition: "These give the average over the time interval. The average is also the value at every instant only if the quantity stays constant.",
        },
        {
          kind: "example",
          title: "A walk that turns back",
          question: md`You walk 12 m forwards, then 4 m back. The whole walk takes 20 s. Find your average speed and your average velocity.`,
          steps: [
            {
              title: "Average speed uses distance",
              md: md`Distance $= 12 + 4 = 16\ \text{m}$

$$\text{average speed} = \frac{16}{20} = 0.80\ \text{m s}^{-1}$$`,
            },
            {
              title: "Average velocity uses displacement",
              md: md`Take forwards as positive. Displacement $= 12 - 4 = +8\ \text{m}$

$$\text{average velocity} = \frac{+8}{20} = +0.40\ \text{m s}^{-1}$$`,
            },
          ],
          answer: md`Average speed $0.80\ \text{m s}^{-1}$. Average velocity $0.40\ \text{m s}^{-1}$ forwards. They differ because you turned round.`,
        },
        {
          kind: "trap",
          title: "A negative acceleration isn’t always slowing down",
          md: md`The sign shows direction. If velocity is $-3\ \text{m s}^{-1}$ and acceleration is $-2\ \text{m s}^{-2}$, both point the same way, so the object **speeds up** backwards. It slows down only when velocity and acceleration have opposite signs.`,
        },
      ],
      quick: {
        points: [
          md`**Distance** is path length. **Displacement** is change in position, with a direction.`,
          md`**Speed** is the rate of change of distance. **Velocity** is the rate of change of displacement. Both use $\text{m s}^{-1}$.`,
          md`**Acceleration** is the rate of change of velocity: $a = \dfrac{\Delta v}{\Delta t}$, in $\text{m s}^{-2}$.`,
          md`Displacement, velocity and acceleration are vectors. Choose a positive direction first.`,
        ],
        trap: md`Negative acceleration doesn’t always mean slowing down. Compare its sign with the sign of the velocity.`,
        recall: {
          prompt: "You run one full lap of a 400 m track in 80 s. What are your average speed and average velocity?",
          answer: md`Average speed is $400 \div 80 = 5.0\ \text{m s}^{-1}$. You finish where you began, so displacement and average velocity are both zero.`,
        },
      },
    },
    {
      id: "motion-graphs",
      blocks: [
        {
          kind: "text",
          md: md`Ask two things of any motion graph. What does its **[gradient](glossary:gradient)** tell me? What does the **area between the line and the time axis** tell me?

| Graph | Gradient gives | Area gives |
|---|---|---|
| Displacement–time | Velocity | – |
| Velocity–time | Acceleration | Displacement |
| Acceleration–time | – | Change in velocity |

Try both on one graph.`,
        },
        { kind: "motion-graph", graph: { start: 6, end: -2, duration: 4 } },
        {
          kind: "text",
          md: md`On a velocity–time graph, the line’s height tells you which way the object is moving, not where it is. Above the axis it moves forwards. Below the axis it moves backwards, so that area counts as **negative** displacement.

- **On the axis:** at rest.
- **Flat, but not on the axis:** steady velocity, zero acceleration.
- **Straight slope:** constant acceleration.
- **Curve:** changing acceleration.

On a displacement–time graph the same shapes mean something else. Flat means at rest, a straight slope means steady velocity, and a curve means the velocity is changing.

Distance–time and speed–time graphs follow the same rules without direction. Gradient gives speed, area gives distance, and neither line goes below zero.`,
        },
        {
          kind: "trap",
          title: "Distance or displacement?",
          md: md`For **displacement**, subtract the area below the axis. For **distance**, add the sizes of both areas. They match only when the object never turns round.`,
        },
        {
          kind: "figure",
          id: "secant-tangent",
          caption: "Joining two points on the curve gives the average velocity between them. The tangent at one point gives the velocity at that instant.",
        },
        {
          kind: "text",
          md: md`To find the velocity at one instant on a curved displacement–time graph:

1. Draw a tangent that just touches the curve at that time. Make it long.
2. Choose two points far apart **on the tangent**, not on the curve.
3. Divide the change in displacement by the change in time.`,
        },
        {
          kind: "example",
          title: "Starting backwards",
          question: md`A trolley’s velocity changes uniformly from $-3\ \text{m s}^{-1}$ to $+6\ \text{m s}^{-1}$ in 6 s. Find its acceleration, its displacement and the distance it travels.`,
          graph: { start: -3, end: 6, duration: 6 },
          steps: [
            {
              title: "Gradient gives acceleration",
              md: md`$$a = \frac{6 - (-3)}{6} = +1.5\ \text{m s}^{-2}$$`,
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
      ],
      quick: {
        points: [
          md`**Displacement–time:** gradient is velocity. Use a tangent for one instant, or join two points for an average.`,
          md`**Velocity–time:** gradient is acceleration. Area is displacement.`,
          md`Area below the time axis is negative displacement: the object is moving backwards.`,
          md`Distance adds the size of every area. Displacement adds them with their signs.`,
        ],
        trap: md`A flat line on a velocity–time graph means steady velocity. It means at rest only if it lies on the axis.`,
        recall: {
          prompt: md`Velocity falls steadily from $+4\ \text{m s}^{-1}$ to $-4\ \text{m s}^{-1}$ in 4 s. What are the displacement and the distance?`,
          answer: md`It turns round at 2 s. The areas are $+4\ \text{m}$ and $-4\ \text{m}$, so displacement is $0$ and distance is $8\ \text{m}$.`,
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
          condition: md`Only for constant acceleration in a straight line. Give $s$, $u$, $v$ and $a$ the same positive direction.`,
        },
        {
          kind: "text",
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
          title: "Braking to a stop",
          question: md`A car travelling at $72\ \text{km h}^{-1}$ brakes with constant acceleration and stops in 40 m. Find its acceleration and the time it takes to stop.`,
          steps: [
            {
              title: "Convert, then list what you know",
              md: md`$$u = \frac{72 \times 1000}{3600} = 20\ \text{m s}^{-1}$$

Taking forwards as positive, $v = 0$ and $s = 40\ \text{m}$.`,
            },
            {
              title: "Time isn’t known, so leave it out",
              md: md`$$\begin{aligned} v^2 &= u^2 + 2as \\ 0 &= 20^2 + 2a(40) \\ a &= -5.0\ \text{m s}^{-2} \end{aligned}$$`,
            },
            {
              title: "Now find the time",
              md: md`$$t = \frac{v - u}{a} = \frac{0 - 20}{-5.0} = 4.0\ \text{s}$$`,
            },
            {
              title: "Check it makes sense",
              md: md`The average velocity is $10\ \text{m s}^{-1}$, and $10 \times 4.0 = 40\ \text{m}$. The minus sign means the acceleration points backwards, against the motion.`,
            },
          ],
          answer: md`Acceleration $-5.0\ \text{m s}^{-2}$. The car stops in $4.0\ \text{s}$.`,
        },
        {
          kind: "steps",
          title: "Where the equations come from",
          md: md`You may be asked to derive these. Start from the definitions of velocity and acceleration, and assume the acceleration is constant.`,
          steps: [
            {
              title: "Use the definition of acceleration",
              md: md`$$a = \frac{v - u}{t} \quad\Rightarrow\quad v = u + at$$`,
            },
            {
              title: "Use the average velocity",
              md: md`Displacement is average velocity times time. The velocity changes steadily, so its average is halfway between $u$ and $v$.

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

$$\begin{aligned} s &= \frac{(u + v)(v - u)}{2a} \\ v^2 &= u^2 + 2as \end{aligned}$$`,
            },
          ],
        },
        {
          kind: "trap",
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
          md: md`In [free fall](glossary:free-fall), gravity is the only force on an object. Without air resistance, everything near the Earth’s surface falls with the same acceleration, $g = 9.81\ \text{m s}^{-2}$ **downwards**, whatever its mass.

This acceleration is constant, so the equations of motion apply.`,
        },
        {
          kind: "example",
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
              md: md`$$\begin{aligned} 0 &= 12.0t - \tfrac{1}{2}(9.81)t^2 \\ t &= \frac{2 \times 12.0}{9.81} = 2.45\ \text{s} \end{aligned}$$

The other solution, $t = 0$, is the throw itself.`,
            },
            {
              title: "Check it makes sense",
              md: md`Going up takes $12.0 \div 9.81 = 1.22\ \text{s}$. That’s half the total, as it should be when the ball returns to the same height.`,
            },
          ],
          answer: md`Greatest height $7.34\ \text{m}$ above the throw. Time in the air $2.45\ \text{s}$.`,
        },
        {
          kind: "trap",
          title: "The acceleration isn’t zero at the top",
          md: md`At its highest point the ball’s **velocity** is zero for an instant. Its **acceleration** is still $9.81\ \text{m s}^{-2}$ downwards. If it weren’t, the ball would hang there.`,
        },
        {
          kind: "text",
          md: md`**Measuring $g$ with a falling ball.** Switching off the electromagnet releases the ball and starts the timer. The ball opens the trapdoor, which stops it.`,
        },
        {
          kind: "figure",
          id: "free-fall-apparatus",
          caption: md`Measure $h$ from the bottom of the ball to the trapdoor, because that is how far the ball falls.`,
        },
        {
          kind: "steps",
          title: "Method and analysis",
          steps: [
            {
              title: "Measure",
              md: md`Measure the height $h$ with a metre rule. Drop the ball several times from the same height and find the mean time $t$.`,
            },
            { title: "Repeat", md: md`Do the same for at least five more heights, spread as widely as you can.` },
            {
              title: "Plot a straight line",
              md: md`The ball starts from rest, so $h = \tfrac{1}{2}gt^2$. Plot $h$ against $t^2$. The points should lie on a straight line through the origin.`,
            },
            {
              title: "Use the gradient",
              md: md`The gradient is $\tfrac{1}{2}g$, so $g = 2 \times \text{gradient}$.`,
            },
          ],
        },
        {
          kind: "example",
          title: "Using sample readings",
          question: md`These readings are made up for practice. Use the first and last rows to estimate $g$.

| $h$ / m | $t$ / s | $t^2 / \text{s}^2$ |
|---|---|---|
| 0.400 | 0.286 | 0.0818 |
| 0.600 | 0.351 | 0.123 |
| 0.800 | 0.403 | 0.162 |
| 1.000 | 0.452 | 0.204 |
| 1.200 | 0.494 | 0.244 |`,
          steps: [
            {
              title: "Find the gradient",
              md: md`$$\frac{1.200 - 0.400}{0.244 - 0.0818} = 4.93\ \text{m s}^{-2}$$

In a real experiment, use the line of best fit and points far apart on it, not two readings.`,
            },
            { title: "Double it", md: md`$$g = 2 \times 4.93 = 9.86\ \text{m s}^{-2}$$` },
          ],
          answer: md`$g \approx 9.9\ \text{m s}^{-2}$, close to $9.81\ \text{m s}^{-2}$.`,
        },
        {
          kind: "trap",
          title: "What if the magnet lets go late?",
          md: md`The timer starts before the ball moves, so every time is slightly too long. Working out $g = 2h/t^2$ from one drop then gives a value that is **too small**. Use only just enough current to hold the ball, so that it lets go quickly. A small, dense ball also keeps air resistance low.`,
        },
      ],
      quick: {
        points: [
          md`Without air resistance, every object falls with $g = 9.81\ \text{m s}^{-2}$ downwards. Use the constant-acceleration equations.`,
          md`Thrown up and caught at the same height: the time up equals the time down.`,
          md`**Measuring $g$:** time a dropped ball over several heights. $h = \tfrac{1}{2}gt^2$, so plot $h$ against $t^2$. Then $g = 2 \times \text{gradient}$.`,
          md`Measure $h$ from the bottom of the ball. Repeat each time and use the mean.`,
        ],
        trap: md`At the top of the flight the velocity is zero, but the acceleration is still $9.81\ \text{m s}^{-2}$ downwards.`,
        recall: {
          prompt: md`Why might a falling-ball experiment give a value of $g$ that is too small?`,
          answer: md`If the electromagnet releases the ball late, every measured time is too long. Since $g = 2h/t^2$, a longer time gives a smaller $g$.`,
        },
      },
    },
    {
      id: "projectiles",
      blocks: [
        {
          kind: "text",
          md: md`Roll a ball off a table and it moves sideways and falls at the same time. Treat these as **two separate motions that share the same time**.

| | Horizontal | Vertical |
|---|---|---|
| Force (no air resistance) | None | Weight |
| Acceleration | $0$ | $9.81\ \text{m s}^{-2}$ down |
| Velocity | Constant | Changes steadily |
| Use | $x = u_x t$ | The four equations of motion |`,
        },
        {
          kind: "figure",
          id: "projectile",
          caption: "The ball’s position at equal time intervals. Each step across is the same. Each step down is bigger than the last.",
        },
        {
          kind: "example",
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
              md: md`$$x = u_x t = 1.5 \times 0.404 = 0.61\ \text{m}$$`,
            },
            {
              title: "Combine the two velocities",
              md: md`Down: $v_y = 9.81 \times 0.404 = 3.96\ \text{m s}^{-1}$

Across: still $1.5\ \text{m s}^{-1}$

$$\begin{aligned} v &= \sqrt{1.5^2 + 3.96^2} = 4.2\ \text{m s}^{-1} \\ \tan\theta &= \frac{3.96}{1.5} \Rightarrow \theta = 69^\circ \end{aligned}$$`,
            },
          ],
          answer: md`It lands $0.61\ \text{m}$ from the table’s edge at $4.2\ \text{m s}^{-1}$, $69^\circ$ below the horizontal.`,
        },
        {
          kind: "text",
          md: md`**Launched at an angle?** Split the starting velocity first. At speed $u$ and angle $\theta$ above the horizontal, $u_x = u\cos\theta$ and $u_y = u\sin\theta$. Then carry on as before.`,
        },
        {
          kind: "trap",
          title: "Faster sideways doesn’t mean longer in the air",
          md: md`The time to fall depends only on the vertical motion. Two balls leaving the same table horizontally at different speeds land at the same moment. The faster one lands further away.`,
        },
      ],
      quick: {
        points: [
          md`Split the motion into horizontal and vertical. They share only the time $t$.`,
          md`**Horizontal:** constant velocity, $x = u_x t$.`,
          md`**Vertical:** constant acceleration $g$ downwards. Use the equations of motion.`,
          md`At an angle $\theta$: $u_x = u\cos\theta$ and $u_y = u\sin\theta$.`,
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
