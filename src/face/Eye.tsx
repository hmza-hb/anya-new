import type { EyeSide, Gaze } from '../domain/types';
import type { EyeShape } from './expressions';
import {
  EYE_CENTER,
  IRIS_RADIUS,
  IRIS_VERTICAL_RADIUS,
  PUPIL_RADIUS,
  buildClosedHappyArc,
  buildEye,
} from './geometry';
import { clamp } from '../lib/clamp';

type EyeProps = {
  side: EyeSide;
  shape: EyeShape;
  gaze: Gaze;
};

function irisFibers(cx: number, cy: number): readonly string[] {
  const paths: string[] = [];
  for (let index = 0; index < 18; index += 1) {
    const angle = (index / 18) * Math.PI * 2;
    const innerX = 62 + (index % 3) * 5;
    const innerY = 72 + (index % 3) * 5;
    const outerX = IRIS_RADIUS - 6 - (index % 2) * 7;
    const outerY = IRIS_VERTICAL_RADIUS - 7 - (index % 2) * 8;
    const spread = 0.055;
    const x1 = cx + Math.cos(angle - spread) * innerX;
    const y1 = cy + Math.sin(angle - spread) * innerY;
    const x2 = cx + Math.cos(angle) * outerX;
    const y2 = cy + Math.sin(angle) * outerY;
    const x3 = cx + Math.cos(angle + spread) * innerX;
    const y3 = cy + Math.sin(angle + spread) * innerY;
    paths.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} Z`);
  }
  return paths;
}

export function Eye({ side, shape, gaze }: EyeProps) {
  const id = `eye-${side}`;
  const geometry = buildEye(side, shape);
  const closed = buildClosedHappyArc(side, shape.smileLift);
  const closedArc = clamp(shape.closedArc, 0, 1);
  const openAmount = 1 - closedArc;
  const outer = side === 'left' ? -1 : 1;
  const lookX = clamp(gaze.x, -1, 1);
  const lookY = clamp(gaze.y, -1, 1);
  const irisX = EYE_CENTER.x + lookX * 26;
  const irisY = EYE_CENTER.y + lookY * 18 - 2;
  const pupilX = irisX + lookX * 8;
  const pupilY = irisY + lookY * 6;
  const pupilRadius = PUPIL_RADIUS * clamp(shape.pupil, 0.6, 1.3);
  const lashWidth = 8 + clamp(shape.openness, 0, 1) * 4 + clamp(shape.smileLift, 0, 1) * 2;
  const lidY = EYE_CENTER.y + 6;
  const openTransform =
    closedArc > 0.001
      ? `translate(0 ${lidY}) scale(1 ${(0.18 + 0.82 * openAmount).toFixed(3)}) translate(0 ${-lidY})`
      : undefined;

  return (
    <g>
      <defs>
        <clipPath id={`${id}-open`}>
          <path d={geometry.opening} />
        </clipPath>
        <clipPath id={`${id}-iris`}>
          <ellipse cx={irisX} cy={irisY} rx={IRIS_RADIUS} ry={IRIS_VERTICAL_RADIUS} />
        </clipPath>
        <radialGradient id={`${id}-sclera`} cx="50%" cy="55%" r="66%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="76%" stopColor="#fffafb" />
          <stop offset="100%" stopColor="#f7dbe1" />
        </radialGradient>
        <radialGradient id={`${id}-iris`} cx="50%" cy="42%" r="64%">
          <stop offset="0%" stopColor="#8c0e2f" />
          <stop offset="28%" stopColor="#c9143d" />
          <stop offset="58%" stopColor="#f43c60" />
          <stop offset="82%" stopColor="#ff8298" />
          <stop offset="100%" stopColor="#6d0a24" />
        </radialGradient>
        <linearGradient id={`${id}-upper-shade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#420618" stopOpacity="0.72" />
          <stop offset="48%" stopColor="#420618" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#420618" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-lower-glow`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd6de" stopOpacity="0" />
          <stop offset="52%" stopColor="#ffc2d0" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#fff0f2" stopOpacity="0.9" />
        </linearGradient>
        <radialGradient id={`${id}-pupil`} cx="46%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#3c0b1a" />
          <stop offset="60%" stopColor="#1b040c" />
          <stop offset="100%" stopColor="#4c0e20" />
        </radialGradient>
        <linearGradient id={`${id}-lash`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a0c1c" />
          <stop offset="100%" stopColor="#5a1730" />
        </linearGradient>
        <linearGradient id={`${id}-lower-fade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#e6a8b4" stopOpacity="0" />
          <stop offset="24%" stopColor="#e6a8b4" stopOpacity="0.72" />
          <stop offset="76%" stopColor="#e6a8b4" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#e6a8b4" stopOpacity="0" />
        </linearGradient>
      </defs>

      <g opacity={openAmount} transform={openTransform}>
        <g clipPath={`url(#${id}-open)`}>
          <ellipse cx={EYE_CENTER.x} cy={EYE_CENTER.y} rx={186} ry={184} fill={`url(#${id}-sclera)`} />
          <ellipse
            cx={EYE_CENTER.x}
            cy={geometry.top + 26}
            rx={150}
            ry={40}
            fill="#d98c9d"
            opacity={0.18}
          />

          <g clipPath={`url(#${id}-iris)`}>
            <ellipse cx={irisX} cy={irisY} rx={IRIS_RADIUS} ry={IRIS_VERTICAL_RADIUS} fill={`url(#${id}-iris)`} />
            <g fill="#ffb3c4" opacity={0.16}>
              {irisFibers(irisX, irisY).map((path, index) => (
                <path key={index} d={path} />
              ))}
            </g>
            <rect
              x={irisX - IRIS_RADIUS}
              y={irisY - IRIS_VERTICAL_RADIUS}
              width={IRIS_RADIUS * 2}
              height={IRIS_VERTICAL_RADIUS * 2}
              fill={`url(#${id}-upper-shade)`}
            />
            <rect
              x={irisX - IRIS_RADIUS}
              y={irisY - IRIS_VERTICAL_RADIUS}
              width={IRIS_RADIUS * 2}
              height={IRIS_VERTICAL_RADIUS * 2}
              fill={`url(#${id}-lower-glow)`}
            />
            <ellipse
              cx={irisX}
              cy={irisY}
              rx={IRIS_RADIUS - 4}
              ry={IRIS_VERTICAL_RADIUS - 4}
              fill="none"
              stroke="#59081e"
              strokeWidth={9}
              opacity={0.75}
            />
            <circle cx={pupilX} cy={pupilY} r={pupilRadius} fill={`url(#${id}-pupil)`} />
            <circle
              cx={pupilX}
              cy={pupilY}
              r={pupilRadius + 6}
              fill="none"
              stroke="#6d0d29"
              strokeWidth={4}
              opacity={0.55}
            />
            <AnimeHighlights cx={irisX} cy={irisY} outer={outer} sparkle={shape.sparkle} />
          </g>

          <ellipse
            cx={geometry.inner.x - outer * 14}
            cy={geometry.inner.y + 4}
            rx={12}
            ry={8}
            fill="#f7bac5"
            opacity={0.85}
          />
        </g>

        <path
          d={geometry.lowerLine}
          fill="none"
          stroke={`url(#${id}-lower-fade)`}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <path d={geometry.lashBand} fill={`url(#${id}-lash)`} />
        <path d={geometry.lashFlick} fill="#3a0c1c" />
        {geometry.spikes.map((path, index) => (
          <path key={index} d={path} fill="#3a0c1c" />
        ))}
        <path
          d={geometry.upperLine}
          fill="none"
          stroke="#3a0c1c"
          strokeWidth={lashWidth}
          strokeLinecap="round"
        />
        <path
          d={`M ${geometry.outer.x} ${geometry.outer.y} L ${geometry.outer.x + outer * 11} ${geometry.outer.y + 13} L ${geometry.outer.x - outer * 5} ${geometry.outer.y + 4} Z`}
          fill="#4a1124"
          opacity={0.7}
        />
      </g>

      <g opacity={closedArc} transform={`translate(0 ${((1 - closedArc) * 14).toFixed(2)})`}>
        <path
          d={closed.arc}
          fill="none"
          stroke="#3a0c1c"
          strokeWidth={11}
          strokeLinecap="round"
        />
        <path
          d={closed.thickCenter}
          fill="none"
          stroke="#3a0c1c"
          strokeWidth={16}
          strokeLinecap="round"
        />
        {closed.lashTicks.map((path, index) => (
          <path
            key={index}
            d={path}
            fill="none"
            stroke="#3a0c1c"
            strokeWidth={5.5}
            strokeLinecap="round"
          />
        ))}
      </g>
    </g>
  );
}

function AnimeHighlights({
  cx,
  cy,
  outer,
  sparkle,
}: {
  cx: number;
  cy: number;
  outer: number;
  sparkle: number;
}) {
  const boost = clamp(sparkle, 0, 1);
  const hx = cx + outer * 44;
  const hy = cy - 50;
  const sx = cx - outer * (40 + boost * 4);
  const sy = cy - (36 + boost * 2);
  const starR = 12 + boost * 22;
  const waist = 2 + boost * 2.5;
  return (
    <g>
      <ellipse
        cx={hx}
        cy={hy}
        rx={30 + boost * 6}
        ry={21 + boost * 14}
        fill="#ffffff"
        transform={`rotate(${(-28 * outer * (1 - boost)).toFixed(2)} ${hx} ${hy})`}
      />
      <path
        d={`M ${sx} ${sy - starR} Q ${sx + waist} ${sy - waist} ${sx + starR} ${sy} Q ${sx + waist} ${sy + waist} ${sx} ${sy + starR} Q ${sx - waist} ${sy + waist} ${sx - starR} ${sy} Q ${sx - waist} ${sy - waist} ${sx} ${sy - starR} Z`}
        fill="#ffffff"
        opacity={0.96}
      />
      {boost > 0.05 && (
        <g opacity={boost}>
          <path
            d={`M ${cx + outer * 66} ${cy + 54} L ${cx + outer * 68} ${cy + 64} L ${cx + outer * 78} ${cy + 66} L ${cx + outer * 68} ${cy + 68} L ${cx + outer * 66} ${cy + 78} L ${cx + outer * 64} ${cy + 68} L ${cx + outer * 54} ${cy + 66} L ${cx + outer * 64} ${cy + 64} Z`}
            fill="#ffffff"
            opacity={0.85}
          />
        </g>
      )}
      <circle cx={cx - outer * 58} cy={cy - 10} r={4.5} fill="#ffffff" opacity={0.92} />
      <circle cx={cx + outer * 10} cy={cy + 24} r={5} fill="#ffffff" opacity={0.78} />
      <path
        d={`M ${cx - 42} ${cy + 62} Q ${cx} ${cy + 102} ${cx + 42} ${cy + 62}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={9}
        strokeLinecap="round"
        opacity={0.62}
      />
    </g>
  );
}
