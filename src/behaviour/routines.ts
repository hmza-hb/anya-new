import type { Expression, Gaze } from '../domain/types';

export type DanceStep = {
  atMs: number;
  expression: Expression;
  gaze: Gaze;
  neck?: { yaw: number; pitch: number };
  drive?: { linear: number; angular: number };
};

export type DanceRoutine = {
  id: string;
  musicId: string;
  durationMs: number;
  steps: readonly DanceStep[];
};

export const DANCE_ROUTINES: readonly DanceRoutine[] = [
  {
    id: 'soft-sway',
    musicId: 'dance.soft',
    durationMs: 12000,
    steps: [
      { atMs: 0, expression: 'happy', gaze: { x: -0.35, y: 0.05 }, neck: { yaw: -12, pitch: 2 } },
      { atMs: 1500, expression: 'curious', gaze: { x: 0.4, y: -0.08 }, neck: { yaw: 14, pitch: 4 } },
      { atMs: 3000, expression: 'happy', gaze: { x: 0, y: -0.12 }, neck: { yaw: 0, pitch: -4 } },
      { atMs: 4500, expression: 'happy', gaze: { x: -0.45, y: 0.08 }, neck: { yaw: -16, pitch: 0 } },
      { atMs: 6000, expression: 'surprised', gaze: { x: 0.1, y: -0.2 }, neck: { yaw: 6, pitch: 8 } },
      { atMs: 7500, expression: 'happy', gaze: { x: 0.42, y: 0.05 }, neck: { yaw: 16, pitch: 2 } },
      { atMs: 9000, expression: 'curious', gaze: { x: -0.2, y: -0.05 }, neck: { yaw: -8, pitch: 0 } },
      { atMs: 10500, expression: 'happy', gaze: { x: 0, y: 0 }, neck: { yaw: 0, pitch: 0 } },
    ],
  },
  {
    id: 'little-bounce',
    musicId: 'dance.soft',
    durationMs: 8000,
    steps: [
      { atMs: 0, expression: 'surprised', gaze: { x: 0, y: -0.25 }, neck: { yaw: 0, pitch: 10 } },
      { atMs: 800, expression: 'happy', gaze: { x: -0.3, y: 0.1 }, neck: { yaw: -10, pitch: -2 } },
      { atMs: 1600, expression: 'happy', gaze: { x: 0.3, y: 0.1 }, neck: { yaw: 10, pitch: -2 } },
      { atMs: 2400, expression: 'curious', gaze: { x: 0, y: -0.15 }, neck: { yaw: 0, pitch: 6 } },
      { atMs: 3200, expression: 'happy', gaze: { x: -0.4, y: 0 }, neck: { yaw: -14, pitch: 2 } },
      { atMs: 4000, expression: 'happy', gaze: { x: 0.4, y: 0 }, neck: { yaw: 14, pitch: 2 } },
      { atMs: 5200, expression: 'sleepy', gaze: { x: 0, y: 0.15 }, neck: { yaw: 0, pitch: -6 } },
      { atMs: 6800, expression: 'happy', gaze: { x: 0, y: 0 }, neck: { yaw: 0, pitch: 0 } },
    ],
  },
];

const byId = new Map(DANCE_ROUTINES.map((routine) => [routine.id, routine]));

export function getRoutine(id: string): DanceRoutine | undefined {
  return byId.get(id);
}
