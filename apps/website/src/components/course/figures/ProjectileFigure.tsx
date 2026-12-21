import { mapLinear, pointsToPath, projectilePosition, trimSegment, type Point } from "./geometry";

const U_HORIZ = 4; // m/s
const H_START = 5; // m
const G = 10; // m/s^2
const T_END = 1.0; // s
const SAMPLE_TIMES = [0, 0.25, 0.5, 0.75, 1.0] as const;

const X_MAX_M = 4;
const Y_MAX_M = 5;
const SCALE_PX_PER_M = 84;

const X_LEFT = 216;
const X_RIGHT = X_LEFT + X_MAX_M * SCALE_PX_PER_M; // 552
const Y_BOTTOM = 464;
const Y_TOP = Y_BOTTOM - Y_MAX_M * SCALE_PX_PER_M; // 44

const VX_ARROW_LEN = 80; // true 4 : 5 ratio with VY_ARROW_LEN
const VY_ARROW_LEN = 100;

function xForMetres(x: number): number {
  return mapLinear(x, 0, X_MAX_M, X_LEFT, X_RIGHT);
}

function yForMetres(y: number): number {
  return mapLinear(y, 0, Y_MAX_M, Y_BOTTOM, Y_TOP);
}

export default function ProjectileFigure() {
  const curvePoints: Point[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = (T_END * i) / steps;
    const pos = projectilePosition(t, U_HORIZ, H_START, G);
    curvePoints.push({ x: xForMetres(pos.x), y: yForMetres(pos.y) });
  }

  const dots = SAMPLE_TIMES.map((t) => {
    const pos = projectilePosition(t, U_HORIZ, H_START, G);
    return {
      t,
      px: xForMetres(pos.x),
      py: yForMetres(pos.y),
    };
  });

  const midDot = dots[2]; // t = 0.5 s: vx = 4 m/s, vy = 5 m/s downward
  const vxArrow = trimSegment(midDot.px, midDot.py, midDot.px + VX_ARROW_LEN, midDot.py, 0, 10);
  const vyArrow = trimSegment(midDot.px, midDot.py, midDot.px, midDot.py + VY_ARROW_LEN, 0, 10);

  return (
    <svg
      viewBox="0 0 640 564"
      role="img"
      aria-labelledby="fig-projectile-title fig-projectile-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-projectile-title">
        Horizontal projectile trajectory showing independent horizontal and vertical motion
      </title>
      <desc id="fig-projectile-desc">
        A ball launched horizontally at 4 m s⁻¹ from a height of 5 m with g equal to 10 m s⁻²
        and no air resistance. Five dots mark equal 0.25 s intervals at t equals 0, 0.25, 0.5,
        0.75, and 1.0 s along the parabolic path, drawn to the same scale horizontally and
        vertically. Vertical dashed guides down to the horizontal axis show equal 1 m steps across,
        while horizontal ticks on the vertical axis show increasing steps down of 0.31 m, 0.94 m,
        1.56 m, and 2.19 m. At t equals 0.5 s, a cyan horizontal arrow of length 4 units represents
        constant horizontal velocity 4 m s⁻¹ and an amber downward arrow of length 5 units
        represents vertical velocity 5 m s⁻¹.
      </desc>

      <defs>
        <marker
          id="fig-projectile-arrow-cyan"
          markerUnits="userSpaceOnUse"
          markerWidth={14}
          markerHeight={12}
          refX={4}
          refY={6}
          orient="auto"
        >
          <path d="M 0 0.5 L 14 6 L 0 11.5 z" className="fill-cyan-600" />
        </marker>
        <marker
          id="fig-projectile-arrow-amber"
          markerUnits="userSpaceOnUse"
          markerWidth={14}
          markerHeight={12}
          refX={4}
          refY={6}
          orient="auto"
        >
          <path d="M 0 0.5 L 14 6 L 0 11.5 z" className="fill-amber-600" />
        </marker>
      </defs>

      {/* Axes */}
      <g className="stroke-slate-300" strokeWidth={3}>
        <line x1={X_LEFT} y1={Y_TOP} x2={X_LEFT} y2={Y_BOTTOM} />
        <line x1={X_LEFT} y1={Y_BOTTOM} x2={X_RIGHT} y2={Y_BOTTOM} />
      </g>

      {/* Vertical dashed projection guides to x-axis (equal steps across) */}
      <g className="stroke-slate-300" strokeWidth={2} strokeDasharray="6 6">
        {dots
          .filter((d) => d.t > 0 && d.t < T_END)
          .map((d) => (
            <line
              key={`vx-${d.t}`}
              x1={d.px}
              y1={d.t === 0.5 ? d.py + VY_ARROW_LEN + 6 : d.py}
              x2={d.px}
              y2={Y_BOTTOM}
            />
          ))}
      </g>

      {/* Horizontal dashed guides to left axis (increasing steps down) */}
      <g className="stroke-slate-300" strokeWidth={1.5} strokeDasharray="5 6">
        {dots
          .filter((d) => d.t > 0 && d.t < T_END)
          .map((d) => (
            <line key={`hy-${d.t}`} x1={X_LEFT} y1={d.py} x2={d.px} y2={d.py} />
          ))}
      </g>

      {/* Ticks on both axes */}
      <g className="stroke-slate-600" strokeWidth={2.5}>
        {dots.map((d) => (
          <line key={`xt-${d.t}`} x1={d.px} y1={Y_BOTTOM - 7} x2={d.px} y2={Y_BOTTOM + 7} />
        ))}
        {dots.map((d) => (
          <line key={`yt-${d.t}`} x1={X_LEFT - 14} y1={d.py} x2={X_LEFT} y2={d.py} />
        ))}
      </g>

      {/* Parabolic path */}
      <path d={pointsToPath(curvePoints)} className="stroke-sky-700" strokeWidth={4} fill="none" />

      {/* Position dots at 0.25 s intervals */}
      {dots.map((d) => (
        <circle key={`dot-${d.t}`} cx={d.px} cy={d.py} r={6} className="fill-sky-700" />
      ))}

      {/* Velocity components at t = 0.5 s in exact 4 : 5 ratio */}
      <line
        x1={vxArrow.x1}
        y1={vxArrow.y1}
        x2={vxArrow.x2}
        y2={vxArrow.y2}
        className="stroke-cyan-600"
        strokeWidth={4}
        markerEnd="url(#fig-projectile-arrow-cyan)"
      />
      <line
        x1={vyArrow.x1}
        y1={vyArrow.y1}
        x2={vyArrow.x2}
        y2={vyArrow.y2}
        className="stroke-amber-600"
        strokeWidth={4}
        markerEnd="url(#fig-projectile-arrow-amber)"
      />

      {/* Velocity component labels */}
      <text
        x={midDot.px + VX_ARROW_LEN / 2}
        y={midDot.py - 16}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-cyan-700"
      >
        <tspan className="italic">v</tspan>
        <tspan dy={5} fontSize={20}>
          x
        </tspan>
      </text>
      <text
        x={midDot.px - 14}
        y={midDot.py + VY_ARROW_LEN / 2 + 8}
        textAnchor="end"
        fontSize={26}
        fontWeight={600}
        className="fill-amber-700"
      >
        <tspan className="italic">v</tspan>
        <tspan dy={5} fontSize={20}>
          y
        </tspan>
      </text>

      {/* Axis and step descriptions */}
      <text
        x={(X_LEFT + X_RIGHT) / 2}
        y={502}
        textAnchor="middle"
        fontSize={24}
        className="fill-slate-600"
      >
        equal steps across
      </text>
      <text
        x={(X_LEFT + X_RIGHT) / 2}
        y={540}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-slate-900"
      >
        horizontal
      </text>

      <text
        x={X_LEFT - 26}
        y={114}
        textAnchor="end"
        fontSize={26}
        fontWeight={600}
        className="fill-slate-900"
      >
        vertical
      </text>
      <text x={X_LEFT - 26} y={356} textAnchor="end" fontSize={24} className="fill-slate-600">
        <tspan x={X_LEFT - 26} dy={0}>bigger steps</tspan>
        <tspan x={X_LEFT - 26} dy={30}>down</tspan>
      </text>
    </svg>
  );
}
