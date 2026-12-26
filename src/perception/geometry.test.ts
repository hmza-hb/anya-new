import { describe, expect, it } from 'vitest';
import {
  closenessFromDistance,
  closenessFromPerson,
  gazeFromHand,
  gazeFromPerson,
  neckForGaze,
} from './geometry';

describe('perception geometry', () => {
  it('maps a pointing hand and person box into gaze coordinates', () => {
    const handGaze = gazeFromHand({ x: 0.9, y: 0.3, dirX: 0.7, dirY: -0.5, confidence: 1 });
    expect(handGaze.x).toBeGreaterThan(0.8);
    expect(handGaze.y).toBeLessThan(-0.3);
    expect(gazeFromPerson({ x: 0.1, y: 0.8, width: 0.2, height: 0.3, confidence: 1 }).x).toBeLessThan(-0.6);
  });

  it('estimates closeness from face size or distance sensor', () => {
    expect(closenessFromPerson({ x: 0.5, y: 0.5, width: 0.5, height: 0.7, confidence: 1 })).toBe(1);
    expect(closenessFromPerson({ x: 0.5, y: 0.5, width: 0.06, height: 0.1, confidence: 1 })).toBe(0);
    expect(closenessFromDistance(40)).toBeGreaterThan(closenessFromDistance(180));
    expect(closenessFromDistance(300)).toBe(0);
  });

  it('clamps neck targets for the physical robot', () => {
    expect(neckForGaze({ x: 2, y: -2 })).toEqual({ yaw: 18, pitch: 8 });
    expect(neckForGaze({ x: -2, y: 2 })).toEqual({ yaw: -18, pitch: -8 });
  });
});
