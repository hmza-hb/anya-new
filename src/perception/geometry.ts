import type { Gaze } from '../domain/types';
import { clamp } from '../lib/clamp';
import type { PersonBox, PointingHand } from './types';

// A raised pointing hand or finger pulls the eyes toward its fingertip and the
// direction it points, so Anya looks where the human is indicating.
export function gazeFromHand(hand: PointingHand): Gaze {
  return {
    x: clamp((hand.x - 0.5) * 1.8 + hand.dirX * 0.22, -0.95, 0.95),
    y: clamp((hand.y - 0.5) * 1.4 + hand.dirY * 0.18, -0.75, 0.75),
  };
}

export function gazeFromPerson(person: PersonBox): Gaze {
  return {
    x: clamp((person.x - 0.5) * 1.7, -0.9, 0.9),
    y: clamp((person.y - 0.5) * 1.2, -0.7, 0.7),
  };
}

/** Face bounding-box width is a practical on-device proxy for how close someone is. */
export function closenessFromPerson(person: PersonBox): number {
  return clamp((person.width - 0.06) / 0.44, 0, 1);
}

export function closenessFromDistance(distanceCm: number): number {
  return clamp(1 - (distanceCm - 20) / 220, 0, 1);
}

export function neckForGaze(gaze: Gaze): { yaw: number; pitch: number } {
  return {
    yaw: clamp(gaze.x * 18, -18, 18),
    pitch: clamp(-gaze.y * 10, -8, 8),
  };
}
