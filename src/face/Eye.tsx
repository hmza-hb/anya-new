import type { EyeSide, Gaze } from '../domain/types';
import type { EyeShape } from './expressions';
import { EYE_CENTER, IRIS_RADIUS, PUPIL_RADIUS, buildEye } from './geometry';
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
    const inner = 58 + (index % 3) * 6;
    const outer = IRIS_RADIUS - 6 - (index % 2) * 8;
    const spread = 0.055;
    const x1 = cx + Math.cos(angle - spread) * inner;
    const y1 = cy + Math.sin(angle - spread) * inner;
    const x2 = cx + Math.cos(angle) * outer;
    const y2 = cy + Math.sin(angle) * outer;
    const x3 = cx + Math.cos(angle + spread) * inner;
    const y3 = cy + Math.sin(angle + spread) * inner;
    paths.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${x3.toFixed(1)} ${y3.toFixed(1)} Z`);
  }
  return paths;
}

export function Eye({ side, shape, gaze }: EyeProps) {
  const id = `eye-${side}`;
  const geometry = buildEye(side, shape);
  const lookX = clamp(gaze.x, -1, 1);
  const lookY = clamp(gaze.y, -1, 1);
  const irisX = EYE_CENTER.x + lookX * 26;
  const irisY = EYE_CENTER.y + lookY * 20 + 8;
  const pupilX = irisX + lookX * 8;
  const pupilY = irisY + lookY * 6;
  const pupilRadius = PUPIL_RADIUS * clamp(shape.pupil, 0.6, 1.3);
  const lashWidth = 8 + clamp(shape.openness, 0, 1) * 4;
  const outer = side === 'left' ? -1 : 1;

  return (
    <g>
      <defs>
        <clipPath id={`${id}-open`}>
          <path d={geometry.opening} />
        </clipPath>
        <clipPath id={`${id}-iris`}>
          <circle cx={irisX} cy={irisY} r={IRIS_RADIUS} />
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
      </defs>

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
          <circle cx={irisX} cy={irisY} r={IRIS_RADIUS} fill={`url(#${id}-iris)`} />
          <g fill="#ffb3c4" opacity={0.16}>
            {irisFibers(irisX, irisY).map((path, index) => (
              <path key={index} d={path} />
            ))}
          </g>
          <rect
            x={irisX - IRIS_RADIUS}
            y={irisY - IRIS_RADIUS}
            width={IRIS_RADIUS * 2}
            height={IRIS_RADIUS * 2}
            fill={`url(#${id}-upper-shade)`}
          />
          <rect
            x={irisX - IRIS_RADIUS}
            y={irisY - IRIS_RADIUS}
            width={IRIS_RADIUS * 2}
            height={IRIS_RADIUS * 2}
            fill={`url(#${id}-lower-glow)`}
          />
          <circle
            cx={irisX}
            cy={irisY}
            r={IRIS_RADIUS - 4}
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
          <AnimeHighlights cx={irisX} cy={irisY} />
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
        stroke="#e6a8b4"
        strokeWidth={2.2}
        strokeLinecap="round"
        opacity={0.8}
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
  );
}

function AnimeHighlights({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <ellipse
        cx={cx - 44}
        cy={cy - 46}
        rx={30}
        ry={21}
        fill="#ffffff"
        transform={`rotate(-28 ${cx - 44} ${cy - 46})`}
      />
      <path
        d={`M ${cx + 40} ${cy - 48} Q ${cx + 42} ${cy - 38} ${cx + 52} ${cy - 36} Q ${cx + 42} ${cy - 34} ${cx + 40} ${cy - 24} Q ${cx + 38} ${cy - 34} ${cx + 28} ${cy - 36} Q ${cx + 38} ${cy - 38} ${cx + 40} ${cy - 48} Z`}
        fill="#ffffff"
        opacity={0.96}
      />
      <circle cx={cx + 58} cy={cy - 12} r={4.5} fill="#ffffff" opacity={0.92} />
      <circle cx={cx - 10} cy={cy + 22} r={5} fill="#ffffff" opacity={0.78} />
      <path
        d={`M ${cx - 40} ${cy + 58} Q ${cx} ${cy + 96} ${cx + 42} ${cy + 56}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth={9}
        strokeLinecap="round"
        opacity={0.62}
      />
    </g>
  );
}
