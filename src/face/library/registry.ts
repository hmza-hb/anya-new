import type { Expression } from '../../domain/types';
import type { EmotionDefinition } from './types';

export const EMOTION_LIBRARY: Readonly<Record<Expression, EmotionDefinition>> = {
  neutral: {
    id: 'neutral',
    mouth: 'tiny',
    sounds: ['cute.hum'],
  },
  happy: {
    id: 'happy',
    mouth: 'open-happy',
    sounds: ['laughter.giggle', 'cute.chime', 'greeting.hello'],
    animation: {
      loopMs: 3400,
      easeMs: 260,
      keyframes: [
        { atMs: 0, closedArc: 1, smileLift: 0.92, sparkle: 0.35, mouthOpen: 0.85, cheekBoost: 0.85 },
        { atMs: 620, closedArc: 1, smileLift: 0.92, sparkle: 0.35, mouthOpen: 0.62, cheekBoost: 0.85 },
        { atMs: 900, closedArc: 0, smileLift: 1, sparkle: 1, mouthOpen: 1, cheekBoost: 1 },
        { atMs: 2100, closedArc: 0, smileLift: 1, sparkle: 0.9, mouthOpen: 0.78, cheekBoost: 1 },
        { atMs: 2380, closedArc: 1, smileLift: 0.92, sparkle: 0.35, mouthOpen: 0.92, cheekBoost: 0.9 },
        { atMs: 3400, closedArc: 1, smileLift: 0.92, sparkle: 0.35, mouthOpen: 0.85, cheekBoost: 0.85 },
      ],
    },
  },
  sad: {
    id: 'sad',
    mouth: 'soft-line',
    sounds: ['cute.hum'],
  },
  surprised: {
    id: 'surprised',
    mouth: 'round',
    sounds: ['effect.notice', 'effect.pop'],
  },
  sleepy: {
    id: 'sleepy',
    mouth: 'soft-line',
    sounds: ['cute.hum'],
  },
  curious: {
    id: 'curious',
    mouth: 'round',
    sounds: ['effect.notice', 'cute.chime'],
  },
};

export function getEmotion(id: Expression): EmotionDefinition {
  return EMOTION_LIBRARY[id];
}

export function soundForEmotion(id: Expression, random: () => number = Math.random): string | undefined {
  const sounds = EMOTION_LIBRARY[id].sounds;
  if (sounds.length === 0) return undefined;
  const index = Math.min(sounds.length - 1, Math.floor(random() * sounds.length));
  return sounds[index];
}
