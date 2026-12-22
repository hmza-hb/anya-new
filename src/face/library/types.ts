import type { Expression } from '../../domain/types';

export type MouthStyle = 'tiny' | 'open-happy' | 'round' | 'soft-line';

export type EmotionKeyframe = {
  atMs: number;
  closedArc: number;
  smileLift: number;
  sparkle: number;
  mouthOpen: number;
  cheekBoost: number;
};

export type EmotionAnimation = {
  loopMs: number;
  easeMs: number;
  keyframes: readonly EmotionKeyframe[];
};

export type EmotionDefinition = {
  id: Expression;
  mouth: MouthStyle;
  sounds: readonly string[];
  animation?: EmotionAnimation;
};

export type EmotionFrame = {
  closedArc: number;
  smileLift: number;
  sparkle: number;
  mouthOpen: number;
  cheekBoost: number;
};

export const REST_FRAME: EmotionFrame = {
  closedArc: 0,
  smileLift: 0,
  sparkle: 0,
  mouthOpen: 0,
  cheekBoost: 0,
};
