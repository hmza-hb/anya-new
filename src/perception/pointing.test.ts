import { describe, expect, it } from 'vitest';
import { pointingHandFromLandmarks, type Landmark } from './pointing';

function makeHand(extendIndex = true): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8 }));
  // Wrist, thumb CMC/MCP, index MCP/PIP/DIP/TIP
  landmarks[0] = { x: 0.5, y: 0.9 };
  landmarks[1] = { x: 0.42, y: 0.82 };
  landmarks[2] = { x: 0.38, y: 0.74 };
  landmarks[3] = { x: 0.36, y: 0.68 };
  landmarks[4] = { x: 0.34, y: 0.62 };
  landmarks[5] = { x: 0.46, y: 0.66 };
  landmarks[6] = extendIndex ? { x: 0.46, y: 0.54 } : { x: 0.46, y: 0.72 };
  landmarks[7] = extendIndex ? { x: 0.46, y: 0.47 } : { x: 0.46, y: 0.76 };
  landmarks[8] = extendIndex ? { x: 0.46, y: 0.4 } : { x: 0.46, y: 0.79 };
  // Middle, ring, pinky curled toward the palm
  for (const base of [9, 13, 17]) {
    landmarks[base] = { x: 0.5 + (base - 9) * 0.02, y: 0.66 };
    landmarks[base + 1] = { x: 0.5 + (base - 9) * 0.02, y: 0.73 };
    landmarks[base + 2] = { x: 0.5 + (base - 9) * 0.02, y: 0.77 };
    landmarks[base + 3] = { x: 0.5 + (base - 9) * 0.02, y: 0.79 };
  }
  return landmarks;
}

describe('pointingHandFromLandmarks', () => {
  it('reads the fingertip and pointing direction from an extended index finger', () => {
    const hand = pointingHandFromLandmarks(makeHand(), true);
    expect(hand).not.toBeNull();
    expect(hand?.x).toBeCloseTo(0.54);
    expect(hand?.y).toBeCloseTo(0.4);
    expect(hand?.dirX).toBeCloseTo(0);
    expect(hand?.dirY).toBeLessThan(-0.9);
  });

  it('recognizes an open palm without a pointing direction', () => {
    const landmarks = makeHand(true);
    for (const base of [9, 13, 17]) {
      landmarks[base + 1] = { x: landmarks[base]!.x, y: 0.54 };
      landmarks[base + 3] = { x: landmarks[base]!.x, y: 0.38 };
    }
    const hand = pointingHandFromLandmarks(landmarks, true);
    expect(hand?.confidence).toBe(0.85);
    expect(hand?.dirX).toBe(0);
    expect(hand?.dirY).toBe(0);
  });

  it('ignores a closed fist or incomplete landmarks', () => {
    expect(pointingHandFromLandmarks(makeHand(false), true)).toBeNull();
    expect(pointingHandFromLandmarks(makeHand().slice(0, 12), true)).toBeNull();
  });
});
