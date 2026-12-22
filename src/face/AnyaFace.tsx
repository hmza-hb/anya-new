import { motion } from 'framer-motion';
import type { Activity, Expression, Gaze } from '../domain/types';
import { Eye } from './Eye';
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

function Mouth({ expression, estop, speaking }: { expression: Expression; estop: boolean; speaking: boolean }) {
  if (estop) {
    return <path d="M 490 426 L 510 426" fill="none" stroke="#c85d76" strokeWidth={3.2} strokeLinecap="round" />;
  }
  if (speaking) {
    return <ellipse cx="500" cy="426" rx="9" ry="7" fill="#d96a82" stroke="#b84963" strokeWidth={2} />;
  }
  if (expression === 'happy') {
    return <path d="M 484 418 Q 500 442 516 418 Z" fill="#d96a82" stroke="#b84963" strokeWidth={2.2} strokeLinejoin="round" />;
  }
  if (expression === 'surprised') {
    return <ellipse cx="500" cy="426" rx="7" ry="9" fill="#d96a82" stroke="#b84963" strokeWidth={2} />;
  }
  if (expression === 'curious') {
    return <ellipse cx="500" cy="426" rx="4.5" ry="6" fill="#d96a82" />;
  }
  if (expression === 'sad') {
    return <path d="M 486 432 Q 500 418 514 432" fill="none" stroke="#c85d76" strokeWidth={3.2} strokeLinecap="round" />;
  }
  if (expression === 'sleepy') {
    return <path d="M 492 426 Q 500 430 508 426" fill="none" stroke="#c85d76" strokeWidth={3} strokeLinecap="round" />;
  }
  return <path d="M 486 422 Q 500 432 514 422" fill="none" stroke="#c85d76" strokeWidth={3.2} strokeLinecap="round" />;
}

export function AnyaFace({ expression, gaze, speaking, estop, activity }: AnyaFaceProps) {
  const pose = useFaceMotion({ expression, gaze, speaking, estop });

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
      <ellipse cx="205" cy="392" rx="82" ry="28" fill="#ffb0c0" opacity="0.42" filter="url(#blush-blur)" />
      <ellipse cx="795" cy="392" rx="82" ry="28" fill="#ffb0c0" opacity="0.42" filter="url(#blush-blur)" />
      <g stroke="#e88b9e" strokeWidth={3} strokeLinecap="round" opacity={0.32}>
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
      <Mouth expression={expression} estop={estop} speaking={speaking} />
    </motion.svg>
  );
}
