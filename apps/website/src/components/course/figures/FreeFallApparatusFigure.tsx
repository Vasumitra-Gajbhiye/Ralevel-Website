import { trimSegment } from "./geometry";

const STAND_X = 76;
const STAND_TOP_Y = 44;
const STAND_BASE_Y = 384;

const DROP_X = 230;
const MAGNET_TOP_Y = 50;
const MAGNET_HEIGHT = 34;
const MAGNET_WIDTH = 48;
const MAGNET_BOTTOM_Y = MAGNET_TOP_Y + MAGNET_HEIGHT;

const BALL_RADIUS = 16;
const BALL_CENTER_Y = MAGNET_BOTTOM_Y + BALL_RADIUS;
const BALL_BOTTOM_Y = BALL_CENTER_Y + BALL_RADIUS;

const TRAPDOOR_TOP_Y = 350;
const TRAPDOOR_HEIGHT = 18;
const TRAPDOOR_WIDTH = 88;
const TRAPDOOR_LEFT_X = DROP_X - TRAPDOOR_WIDTH / 2;
const TRAPDOOR_RIGHT_X = DROP_X + TRAPDOOR_WIDTH / 2;
const TRAPDOOR_MID_Y = TRAPDOOR_TOP_Y + TRAPDOOR_HEIGHT / 2;

const DIM_X = 148;

const TIMER_X = 434;
const TIMER_Y = 176;
const TIMER_W = 160;
const TIMER_H = 96;
const TIMER_MID_X = TIMER_X + TIMER_W / 2;

export default function FreeFallApparatusFigure() {
  const heightArrow = trimSegment(DIM_X, BALL_BOTTOM_Y, DIM_X, TRAPDOOR_TOP_Y, 10, 10);
  const magnetMidY = MAGNET_TOP_Y + MAGNET_HEIGHT / 2;
  const magnetLeftX = DROP_X - MAGNET_WIDTH / 2;
  const magnetRightX = DROP_X + MAGNET_WIDTH / 2;

  return (
    <svg
      viewBox="0 0 640 424"
      role="img"
      aria-labelledby="fig-free-fall-title fig-free-fall-desc"
      className="h-auto w-full"
      letterSpacing="normal"
    >
      <title id="fig-free-fall-title">Free-fall apparatus for measuring gravitational acceleration</title>
      <desc id="fig-free-fall-desc">
        An electromagnet clamped to a vertical stand holds a steel ball directly above a trapdoor
        switch. A vertical dashed line marks the ball&apos;s fall path to the trapdoor. A timer box
        on the right connects with wires to both the electromagnet and the trapdoor. A vertical
        dimension arrow on the left marks the height h measured from the bottom of the steel ball
        to the top surface of the trapdoor.
      </desc>

      <defs>
        <marker
          id="fig-free-fall-arrow-amber"
          markerUnits="userSpaceOnUse"
          markerWidth={12}
          markerHeight={12}
          refX={2}
          refY={6}
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 12 6 L 0 11 z" className="fill-amber-600" />
        </marker>
      </defs>

      {/* Clamp stand */}
      <g className="stroke-slate-600" strokeLinecap="round">
        <line x1={STAND_X} y1={STAND_TOP_Y} x2={STAND_X} y2={STAND_BASE_Y} strokeWidth={5} />
        <line x1={44} y1={STAND_BASE_Y} x2={136} y2={STAND_BASE_Y} strokeWidth={6} />
        <line x1={STAND_X} y1={magnetMidY} x2={magnetLeftX} y2={magnetMidY} strokeWidth={4} />
      </g>
      <rect
        x={STAND_X - 7}
        y={magnetMidY - 8}
        width={14}
        height={16}
        rx={2}
        className="fill-slate-300 stroke-slate-600"
        strokeWidth={2}
      />

      {/* Thin slate right-angled wires to timer */}
      <g className="stroke-slate-600" strokeWidth={2} fill="none">
        <polyline points={`${magnetRightX},${magnetMidY} ${TIMER_MID_X},${magnetMidY} ${TIMER_MID_X},${TIMER_Y}`} />
        <polyline
          points={`${TRAPDOOR_RIGHT_X},${TRAPDOOR_MID_Y} ${TIMER_MID_X},${TRAPDOOR_MID_Y} ${TIMER_MID_X},${TIMER_Y + TIMER_H}`}
        />
      </g>

      {/* Electromagnet */}
      <rect
        x={magnetLeftX}
        y={MAGNET_TOP_Y}
        width={MAGNET_WIDTH}
        height={MAGNET_HEIGHT}
        rx={4}
        className="fill-cyan-100 stroke-sky-700"
        strokeWidth={3}
      />
      <line
        x1={magnetLeftX + 6}
        y1={MAGNET_TOP_Y + 11}
        x2={magnetRightX - 6}
        y2={MAGNET_TOP_Y + 11}
        className="stroke-sky-700"
        strokeWidth={2}
      />
      <line
        x1={magnetLeftX + 6}
        y1={MAGNET_TOP_Y + 23}
        x2={magnetRightX - 6}
        y2={MAGNET_TOP_Y + 23}
        className="stroke-sky-700"
        strokeWidth={2}
      />

      {/* Steel ball */}
      <circle
        cx={DROP_X}
        cy={BALL_CENTER_Y}
        r={BALL_RADIUS}
        className="fill-sky-700 stroke-slate-900"
        strokeWidth={2}
      />

      {/* Dashed fall path */}
      <line
        x1={DROP_X}
        y1={BALL_BOTTOM_Y}
        x2={DROP_X}
        y2={TRAPDOOR_TOP_Y}
        className="stroke-sky-700"
        strokeWidth={2}
        strokeDasharray="6 6"
      />

      {/* Trapdoor switch */}
      <rect
        x={TRAPDOOR_LEFT_X}
        y={TRAPDOOR_TOP_Y}
        width={TRAPDOOR_WIDTH}
        height={TRAPDOOR_HEIGHT}
        rx={3}
        className="fill-cyan-100 stroke-sky-700"
        strokeWidth={3}
      />
      <circle cx={TRAPDOOR_LEFT_X + 10} cy={TRAPDOOR_MID_Y} r={3.5} className="fill-sky-700" />

      {/* Height h dimension guides and arrow (from bottom of ball to trapdoor top surface) */}
      <g className="stroke-slate-600" strokeWidth={1.5} strokeDasharray="4 4">
        <line x1={DIM_X - 10} y1={BALL_BOTTOM_Y} x2={DROP_X - BALL_RADIUS - 4} y2={BALL_BOTTOM_Y} />
        <line x1={DIM_X - 10} y1={TRAPDOOR_TOP_Y} x2={TRAPDOOR_LEFT_X - 4} y2={TRAPDOOR_TOP_Y} />
      </g>
      <line
        x1={heightArrow.x1}
        y1={heightArrow.y1}
        x2={heightArrow.x2}
        y2={heightArrow.y2}
        className="stroke-amber-600"
        strokeWidth={3}
        markerStart="url(#fig-free-fall-arrow-amber)"
        markerEnd="url(#fig-free-fall-arrow-amber)"
      />
      <text
        x={DIM_X - 16}
        y={(BALL_BOTTOM_Y + TRAPDOOR_TOP_Y) / 2 + 9}
        textAnchor="end"
        fontSize={28}
        fontWeight={600}
        className="fill-amber-700 italic"
      >
        h
      </text>

      {/* Timer box */}
      <rect
        x={TIMER_X}
        y={TIMER_Y}
        width={TIMER_W}
        height={TIMER_H}
        rx={8}
        className="fill-cyan-100 stroke-sky-700"
        strokeWidth={3}
      />
      <text
        x={TIMER_MID_X}
        y={TIMER_Y + TIMER_H / 2 + 9}
        textAnchor="middle"
        fontSize={26}
        fontWeight={600}
        className="fill-slate-900"
      >
        timer
      </text>

      {/* Component labels */}
      <text x={DROP_X} y={34} textAnchor="middle" fontSize={26} className="fill-slate-900">
        electromagnet
      </text>
      <text
        x={DROP_X + BALL_RADIUS + 16}
        y={BALL_CENTER_Y + 9}
        textAnchor="start"
        fontSize={26}
        className="fill-slate-900"
      >
        steel ball
      </text>
      <text x={DROP_X} y={406} textAnchor="middle" fontSize={26} className="fill-slate-900">
        trapdoor
      </text>
    </svg>
  );
}
