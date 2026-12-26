import type { Gaze } from '../domain/types';

// All vision coordinates are normalized to [0, 1] in the *viewer's* frame:
// x = 0 left, x = 1 right, y = 0 top, y = 1 bottom.
export type PointingHand = {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  confidence: number;
};

export type PersonBox = {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
};

export type PerceptionObservation = {
  atMs: number;
  person: PersonBox | null;
  hand: PointingHand | null;
  distanceCm: number | null;
};

export type AnticipationPhase = 'idle' | 'notice' | 'turn' | 'holding';

export type AnticipationOutput = {
  phase: AnticipationPhase;
  gaze: Gaze | null;
  neck: { yaw: number; pitch: number; ms: number } | null;
  approaching: boolean;
  closeness: number;
  notice: boolean;
};

export type AnticipationConfig = {
  /** Eyes lock onto the person before the head begins to move. */
  headDelayMs: number;
  /** Smooth head turn duration once anticipation starts. */
  headDurationMs: number;
  /** How long to hold the last target after detection drops out. */
  lossHoldMs: number;
  /** Minimum change in closeness to count as an approach. */
  approachThreshold: number;
};
