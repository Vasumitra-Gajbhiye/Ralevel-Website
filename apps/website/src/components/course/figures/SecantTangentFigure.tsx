import {
  constantAccelDisplacement,
  mapLinear,
  pointsToPath,
  secantDisplacement,
  tangentDisplacement,
  type Point,
} from "./geometry";
import { SvgUnits } from "../lesson/Units";

const ACCEL = 1; // s = 0.5 * 1 * t^2
const T_MIN = 0;
const T_MAX = 4;
const S_MIN = 0;
const S_MAX = 8;
const T_TOUCH = 3;

const X_LEFT = 96;
const X_RIGHT = 584;
const Y_BOTTOM = 360;
const Y_TOP = 64;

const T_TICKS = [0, 2, 4] as const;
const S_TICKS = [0, 4, 8] as const;

function xForT(t: number): number {
  return mapLinear(t, T_MIN, T_MAX, X_LEFT, X_RIGHT);
}

function yForS(s: number): number {
  return mapLinear(s, S_MIN, S_MAX, Y_BOTTOM, Y_TOP);
}

export default function SecantTangentFigure() {
  const curvePoints: Point[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = T_MIN + ((T_MAX - T_MIN) * i) / steps;
    curvePoints.push({ x: xForT(t), y: yForS(constantAccelDisplacement(t, ACCEL)) });
  }

  const secantStartT = -0.15;
  const secantEndT = 4.22;
  const secantStart: Point = {
    x: xForT(secantStartT),
    y: yForS(secantDisplacement(secantStartT, 0, 4, ACCEL)),
  };
  const secantEnd: Point = {
    x: xForT(secantEndT),
    y: yForS(secantDisplacement(secantEndT, 0, 4, ACCEL)),
  };

  const tangentStartT = 1.5;
  const tangentEndT = 4.15;
  const tangentStart: Point = {
    x: xForT(tangentStartT),
    y: yForS(tangentDisplacement(tangentStartT, T_TOUCH, ACCEL)),
  };
  const tangentEnd: Point = {
    x: xForT(tangentEndT),
    y: yForS(tangentDisplacement(tangentEndT, T_TOUCH, ACCEL)),
  };

  const touchPoint: Point = {
    x: xForT(T_TOUCH),
    y: yForS(constantAccelDisplacement(T_TOUCH, ACCEL)),
  };

  return (
    <svg
      viewBox="0 0 640 444"
      role="img"
      aria-labelledby="fig-secant-tangent-title fig-secant-tangent-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-secant-tangent-title">
        Displacement-time graph comparing average and instantaneous velocity
      </title>
      <desc id="fig-secant-tangent-desc">
        Displacement s in metres against time t in seconds for the curve s equals 0.5 t squared
        from t equals 0 to 4 s and s equals 0 to 8 m. A dashed amber secant line joins (0, 0) and
        (4, 8), showing an average velocity over 4 s of 2 m s⁻¹. A solid cyan tangent line touches
        the curve at t equals 3 s, s equals 4.5 m, showing an instantaneous velocity at 3 s of 3 m s⁻¹.
      </desc>

      {/* Gridlines */}
      <g className="stroke-slate-300" strokeWidth={1.25}>
        {T_TICKS.filter((t) => t > 0).map((t) => (
          <line key={`gt-${t}`} x1={xForT(t)} y1={Y_TOP} x2={xForT(t)} y2={Y_BOTTOM} />
        ))}
        {S_TICKS.filter((s) => s > 0).map((s) => (
          <line key={`gs-${s}`} x1={X_LEFT} y1={yForS(s)} x2={X_RIGHT} y2={yForS(s)} />
        ))}
      </g>

      {/* Axes and ticks */}
      <g className="stroke-slate-300" strokeWidth={3}>
        <line x1={X_LEFT} y1={Y_TOP} x2={X_LEFT} y2={Y_BOTTOM} />
        <line x1={X_LEFT} y1={Y_BOTTOM} x2={X_RIGHT} y2={Y_BOTTOM} />
        {T_TICKS.map((t) => (
          <line
            key={`xt-${t}`}
            x1={xForT(t)}
            y1={Y_BOTTOM}
            x2={xForT(t)}
            y2={Y_BOTTOM + 8}
          />
        ))}
        {S_TICKS.map((s) => (
          <line
            key={`ys-${s}`}
            x1={X_LEFT - 8}
            y1={yForS(s)}
            x2={X_LEFT}
            y2={yForS(s)}
          />
        ))}
      </g>

      {/* Tick labels */}
      <text x={X_LEFT} y={Y_BOTTOM + 34} textAnchor="middle" fontSize={24} className="fill-slate-600">
        0
      </text>
      {T_TICKS.filter((t) => t > 0).map((t) => (
        <text
          key={`tl-${t}`}
          x={xForT(t)}
          y={Y_BOTTOM + 34}
          textAnchor="middle"
          fontSize={24}
          className="fill-slate-600"
        >
          {t}
        </text>
      ))}
      {S_TICKS.filter((s) => s > 0).map((s) => (
        <text
          key={`sl-${s}`}
          x={X_LEFT - 14}
          y={yForS(s) + 8}
          textAnchor="end"
          fontSize={24}
          className="fill-slate-600"
        >
          {s}
        </text>
      ))}

      {/* Axis labels */}
      <text x={X_LEFT} y={38} textAnchor="middle" fontSize={26} fontWeight={600} className="fill-slate-900">
        <tspan className="italic">s</tspan> / m
      </text>
      <text
        x={(X_LEFT + X_RIGHT) / 2}
        y={432}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-slate-900"
      >
        <tspan className="italic">t</tspan> / s
      </text>

      {/* Curve s = 0.5 t^2 */}
      <path d={pointsToPath(curvePoints)} className="stroke-sky-700" strokeWidth={4} fill="none" />

      {/* Dashed amber secant (0,0) -> (4,8) */}
      <line
        x1={secantStart.x}
        y1={secantStart.y}
        x2={secantEnd.x}
        y2={secantEnd.y}
        className="stroke-amber-600"
        strokeWidth={3.5}
        strokeDasharray="10 7"
      />

      {/* Solid cyan-600 tangent at t = 3 s */}
      <line
        x1={tangentStart.x}
        y1={tangentStart.y}
        x2={tangentEnd.x}
        y2={tangentEnd.y}
        className="stroke-cyan-600"
        strokeWidth={4}
      />
      <circle
        cx={touchPoint.x}
        cy={touchPoint.y}
        r={7}
        className="fill-cyan-600 stroke-white"
        strokeWidth={2.5}
      />

      {/* Secant label in open upper-left quadrant */}
      <text x={112} y={148} textAnchor="start" fontSize={24} fontWeight={600} className="fill-amber-700">
        <tspan x={112} dy={0}>average over 4 s:</tspan>
        <tspan x={112} dy={30}><SvgUnits>2 m s⁻¹</SvgUnits></tspan>
      </text>

      {/* Tangent label in open lower-right area near the tangent */}
      <text x={426} y={266} textAnchor="start" fontSize={24} fontWeight={600} className="fill-cyan-700">
        <tspan x={426} dy={0}>at 3 s:</tspan>
        <tspan x={426} dy={30}><SvgUnits>3 m s⁻¹</SvgUnits></tspan>
      </text>
    </svg>
  );
}
