import { clamp } from '../lib/clamp';
import { DanceEye } from './DanceEye';
import type { DanceFrame } from './types';

export function DanceFace({ frame }: { frame: DanceFrame }) {
  const { head, mouth, blush } = frame;
  const mouthScale = 0.32 + clamp(mouth.open, 0.12, 1) * 0.82;
  const headTransform =
    `translate(500 250) ` +
    `translate(${head.translateX.toFixed(2)} ${head.translateY.toFixed(2)}) ` +
    `rotate(${head.rotate.toFixed(2)}) ` +
    `scale(${head.scale.toFixed(3)}) ` +
    `translate(-500 -250)`;

  return (
    <svg
      viewBox="0 0 1000 500"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      role="img"
      aria-label={`Anya dancing to ${frame.title}`}
    >
      <defs>
        <filter id="dance-blush-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      <g transform={headTransform}>
        <ellipse cx="205" cy="392" rx="82" ry="28" fill="#ffb0c0" opacity={blush.toFixed(3)} filter="url(#dance-blush-blur)" />
        <ellipse cx="795" cy="392" rx="82" ry="28" fill="#ffb0c0" opacity={blush.toFixed(3)} filter="url(#dance-blush-blur)" />
        <g stroke="#e88b9e" strokeWidth={3} strokeLinecap="round" opacity={(blush * 0.76).toFixed(3)}>
          <path d="M 172 390 L 160 402" />
          <path d="M 192 388 L 180 402" />
          <path d="M 212 390 L 200 402" />
          <path d="M 788 390 L 776 402" />
          <path d="M 808 388 L 796 402" />
          <path d="M 828 390 L 816 402" />
        </g>
        <g transform="translate(48 28)">
          <DanceEye side="left" frame={frame} />
        </g>
        <g transform="translate(552 28)">
          <DanceEye side="right" frame={frame} />
        </g>
        <circle cx="500" cy="396" r="3.2" fill="#e39aa6" />
        <g transform={`translate(0 416) scale(1 ${mouthScale.toFixed(3)}) translate(0 -416)`}>
          <path
            d="M 478 416 Q 500 424 522 416 Q 519 448 500 450 Q 481 448 478 416 Z"
            fill="#c94d6a"
            stroke="#a63853"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path d="M 486 438 Q 500 430 514 438 Q 508 448 500 448 Q 492 448 486 438 Z" fill="#ff9eb2" />
        </g>
      </g>
    </svg>
  );
}
