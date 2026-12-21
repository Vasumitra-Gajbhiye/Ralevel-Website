import { SvgUnits } from "@/components/course/lesson/Units";
import { constantAccelDisplacement, mapLinear, pointsToPath, type Point } from "./geometry";

// Speeds up at 2 m/s² for 2 s, holds 4 m/s for 2 s, then slows at 2 m/s² for 2 s.
const ACCEL = 2;
const TOP_SPEED = 4;

const LEFT = 96;
const RIGHT = 612;
const HEIGHT = 170;

const x = (t: number) => mapLinear(t, 0, 6, LEFT, RIGHT);

function displacement(t: number) {
  if (t <= 2) return constantAccelDisplacement(t, ACCEL);
  if (t <= 4) return 4 + TOP_SPEED * (t - 2);
  return 12 + TOP_SPEED * (t - 4) - constantAccelDisplacement(t - 4, ACCEL);
}

/** One panel's axes: a title, the values that matter and faint lines at each change. */
function Axes({
  top,
  title,
  ticks,
  zero,
  y,
}: {
  top: number;
  title: string;
  ticks: number[];
  zero: number;
  y: (value: number) => number;
}) {
  return (
    <>
      <text x={LEFT} y={top - 18} fontSize={24} fontWeight={600} className="fill-slate-900">
        <SvgUnits>{title}</SvgUnits>
      </text>
      <g className="stroke-slate-300" strokeWidth={2} strokeDasharray="5 6">
        {[2, 4, 6].map((t) => (
          <line key={t} x1={x(t)} y1={top} x2={x(t)} y2={top + HEIGHT} />
        ))}
      </g>
      <g className="stroke-slate-400" strokeWidth={3}>
        <line x1={LEFT} y1={top} x2={LEFT} y2={top + HEIGHT} />
        <line x1={LEFT} y1={y(zero)} x2={RIGHT} y2={y(zero)} />
      </g>
      {ticks.map((value) => (
        <text key={value} x={LEFT - 14} y={y(value) + 8} textAnchor="end" fontSize={24} className="fill-slate-600">
          {String(value).replace("-", "−")}
        </text>
      ))}
    </>
  );
}

export default function ThreeGraphsFigure() {
  const [sTop, vTop, aTop] = [88, 326, 564];
  const sY = (s: number) => mapLinear(s, 0, 16, sTop + HEIGHT, sTop);
  const vY = (v: number) => mapLinear(v, 0, TOP_SPEED, vTop + HEIGHT, vTop + 20);
  const aY = (a: number) => mapLinear(a, -ACCEL, ACCEL, aTop + HEIGHT - 14, aTop + 14);

  const curve: Point[] = Array.from({ length: 61 }, (_, i) => ({ x: x(i / 10), y: sY(displacement(i / 10)) }));
  const velocity = pointsToPath([
    { x: x(0), y: vY(0) },
    { x: x(2), y: vY(TOP_SPEED) },
    { x: x(4), y: vY(TOP_SPEED) },
    { x: x(6), y: vY(0) },
  ]);
  const line = { className: "stroke-sky-700", strokeWidth: 5, fill: "none", strokeLinejoin: "round" } as const;

  return (
    <svg
      viewBox="0 0 640 806"
      role="img"
      aria-labelledby="fig-three-graphs-title fig-three-graphs-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-three-graphs-title">Displacement, velocity and acceleration graphs for one journey</title>
      <desc id="fig-three-graphs-desc">
        Three graphs share a time axis from 0 to 6 seconds. From 0 to 2 seconds the object speeds up: displacement
        curves upwards from 0 to 4 metres, velocity rises in a straight line from 0 to 4 metres per second, and
        acceleration is 2 metres per second squared. From 2 to 4 seconds it moves steadily: displacement is a straight
        slope up to 12 metres, velocity is flat at 4 metres per second, and acceleration is zero. From 4 to 6 seconds it
        slows down: displacement levels off at 16 metres, velocity falls in a straight line to zero, and acceleration is
        minus 2 metres per second squared. The area under the velocity graph is shaded and labelled 16 metres.
      </desc>

      <g fontSize={24} textAnchor="middle" className="fill-slate-600">
        <text x={x(1)} y={26}>speeds up</text>
        <text x={x(3)} y={26}>steady</text>
        <text x={x(5)} y={26}>slows down</text>
      </g>

      <Axes top={sTop} title="Displacement / m" ticks={[0, 4, 12, 16]} zero={0} y={sY} />
      <path d={pointsToPath(curve)} {...line} />

      <path d={`${velocity} Z`} className="fill-cyan-100" />
      <Axes top={vTop} title="Velocity / m s⁻¹" ticks={[0, 4]} zero={0} y={vY} />
      <path d={velocity} {...line} />
      <text x={x(3)} y={vY(1.6)} textAnchor="middle" fontSize={24} fontWeight={600} className="fill-cyan-900">
        area = 16 m
      </text>

      <Axes top={aTop} title="Acceleration / m s⁻²" ticks={[-2, 0, 2]} zero={0} y={aY} />
      {([[0, 2, 2], [2, 4, 0], [4, 6, -2]] as const).map(([from, to, a]) => (
        <line key={from} x1={x(from)} y1={aY(a)} x2={x(to)} y2={aY(a)} {...line} />
      ))}

      <g fontSize={24} textAnchor="middle" className="fill-slate-600">
        {[0, 2, 4, 6].map((t) => (
          <text key={t} x={x(t)} y={aTop + HEIGHT + 28}>
            {t}
          </text>
        ))}
        <text x={(LEFT + RIGHT) / 2} y={aTop + HEIGHT + 64}>Time / s</text>
      </g>
    </svg>
  );
}
