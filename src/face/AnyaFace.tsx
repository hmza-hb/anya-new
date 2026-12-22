import { motion } from 'framer-motion';
import type { Activity, Expression, Gaze } from '../domain/types';
import { clamp } from '../lib/clamp';
import { Eye } from './Eye';
import { getEmotion } from './library/registry';
import type { EmotionFrame } from './library/types';
import { useFaceMotion } from './useFaceMotion';

type AnyaFaceProps = {
  expression: Expression;
  gaze: Gaze;
  speaking: boolean;
  estop: boolean;
  activity: Activity;
};

function labelFor(expression: Expression, activity: Activity, estop: boolean): string {
  if (estop) return 'Anya, stopped';
  if (activity === 'sleeping') return 'Anya, sleeping';
  if (activity === 'listening') return 'Anya, listening';
  if (activity === 'thinking') return 'Anya, thinking';
  if (activity === 'speaking') return 'Anya, speaking';
  if (activity === 'dancing') return 'Anya, dancing';
  return `Anya, ${expression}`;
}

function Mouth({
  expression,
  estop,
  speaking,
  frame,
}: {
  expression: Expression;
  estop: boolean;
  speaking: boolean;
  frame: EmotionFrame;
}) {
  const style = getEmotion(expression).mouth;
  if (estop) {
    return <path d="M 490 426 L 510 426" fill="none" stroke="#c85d76" strokeWidth={3.2} strokeLinecap="round" />;
  }
  if (speaking) {
    const boost = style === 'open-happy' ? frame.mouthOpen : 0;
    return (
      <ellipse
        cx="500"
        cy="426"
        rx={9 + boost * 2}
        ry={7 + boost * 3}
        fill="#d96a82"
        stroke="#b84963"
        strokeWidth={2}
      />
    );
  }
  if (style === 'open-happy') {
    const open = clamp(frame.mouthOpen, 0.15, 1);
    const scaleY = 0.35 + open * 0.65;
    return (
      <g transform={`translate(0 416) scale(1 ${scaleY.toFixed(3)}) translate(0 -416)`}>
        <path
          d="M 478 416 Q 500 424 522 416 Q 519 448 500 450 Q 481 448 478 416 Z"
          fill="#c94d6a"
          stroke="#a63853"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <path
          d="M 486 438 Q 500 430 514 438 Q 508 448 500 448 Q 492 448 486 438 Z"
          fill="#ff9eb2"
        />
      </g>
    );
  }
  if (style === 'round') {
    return <ellipse cx="500" cy="426" rx="7" ry="9" fill="#d96a82" stroke="#b84963" strokeWidth={2} />;
  }
  if (style === 'soft-line') {
    const sad = expression === 'sad';
    return (
      <path
        d={sad ? 'M 486 432 Q 500 418 514 432' : 'M 492 426 Q 500 430 508 426'}
        fill="none"
        stroke="#c85d76"
        strokeWidth={3.2}
        strokeLinecap="round"
      />
    );
  }
  return <path d="M 486 422 Q 500 432 514 422" fill="none" stroke="#c85d76" strokeWidth={3.2} strokeLinecap="round" />;
}

export function AnyaFace({ expression, gaze, speaking, estop, activity }: AnyaFaceProps) {
  const pose = useFaceMotion({ expression, gaze, speaking, estop });
  const blush = 0.42 + pose.emotion.cheekBoost * 0.2;
  const blushStrokes = 0.32 + pose.emotion.cheekBoost * 0.16;

  return (
    <motion.svg
      viewBox="0 0 1000 500"
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full"
      role="img"
      aria-label={labelFor(expression, activity, estop)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
    >
      <defs>
        <filter id="blush-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      <ellipse cx="205" cy="392" rx="82" ry="28" fill="#ffb0c0" opacity={blush.toFixed(3)} filter="url(#blush-blur)" />
      <ellipse cx="795" cy="392" rx="82" ry="28" fill="#ffb0c0" opacity={blush.toFixed(3)} filter="url(#blush-blur)" />
      <g stroke="#e88b9e" strokeWidth={3} strokeLinecap="round" opacity={blushStrokes.toFixed(3)}>
        <path d="M 172 390 L 160 402" />
        <path d="M 192 388 L 180 402" />
        <path d="M 212 390 L 200 402" />
        <path d="M 788 390 L 776 402" />
        <path d="M 808 388 L 796 402" />
        <path d="M 828 390 L 816 402" />
      </g>
      <g transform="translate(48 28)">
        <Eye side="left" shape={pose.left.shape} gaze={pose.left.gaze} />
      </g>
      <g transform="translate(552 28)">
        <Eye side="right" shape={pose.right.shape} gaze={pose.right.gaze} />
      </g>
      <circle cx="500" cy="396" r="3.2" fill="#e39aa6" />
      <Mouth expression={expression} estop={estop} speaking={speaking} frame={pose.emotion} />
    </motion.svg>
  );
}
