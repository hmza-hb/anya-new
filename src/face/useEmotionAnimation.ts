import type { Expression } from '../domain/types';
import { getEmotion } from './library/registry';
import { REST_FRAME, type EmotionFrame, type EmotionKeyframe } from './library/types';

function smooth(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function interpolate(a: EmotionKeyframe, b: EmotionKeyframe, t: number): EmotionFrame {
  return {
    closedArc: mix(a.closedArc, b.closedArc, t),
    smileLift: mix(a.smileLift, b.smileLift, t),
    sparkle: mix(a.sparkle, b.sparkle, t),
    mouthOpen: mix(a.mouthOpen, b.mouthOpen, t),
    cheekBoost: mix(a.cheekBoost, b.cheekBoost, t),
  };
}

export function sampleEmotion(
  expression: Expression,
  elapsedMs: number,
  reducedMotion = false,
): EmotionFrame {
  const animation = getEmotion(expression).animation;
  if (!animation || animation.keyframes.length < 2) return REST_FRAME;
  if (reducedMotion) {
    return { closedArc: 0, smileLift: 0.9, sparkle: 0.7, mouthOpen: 0.75, cheekBoost: 0.8 };
  }
  const frames = animation.keyframes;
  const loopMs = Math.max(1, animation.loopMs);
  const at = ((elapsedMs % loopMs) + loopMs) % loopMs;
  let index = 0;
  while (index < frames.length - 2 && (frames[index + 1]?.atMs ?? 0) <= at) index += 1;
  const a = frames[index];
  const b = frames[index + 1];
  if (!a || !b) return REST_FRAME;
  const transitionStart = Math.max(a.atMs, b.atMs - animation.easeMs);
  const progress = smooth((at - transitionStart) / Math.max(1, b.atMs - transitionStart));
  return interpolate(a, b, progress);
}
