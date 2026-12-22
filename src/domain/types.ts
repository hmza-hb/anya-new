export const EXPRESSIONS = [
  'neutral',
  'happy',
  'sad',
  'surprised',
  'sleepy',
  'curious',
] as const;

export type Expression = (typeof EXPRESSIONS)[number];

export const APP_MODES = ['character', 'conversation', 'performance'] as const;

export type AppMode = (typeof APP_MODES)[number];

export const ACTIVITIES = [
  'idle',
  'listening',
  'thinking',
  'speaking',
  'dancing',
  'sleeping',
  'reacting',
  'manual',
] as const;

export type Activity = (typeof ACTIVITIES)[number];

export type Gaze = {
  x: number;
  y: number;
};

export type EyeSide = 'left' | 'right';

export function isExpression(value: unknown): value is Expression {
  return typeof value === 'string' && (EXPRESSIONS as readonly string[]).includes(value);
}
