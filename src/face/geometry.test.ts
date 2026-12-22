import { describe, expect, it } from 'vitest';
import { shapeFor } from './expressions';
import { EYE_CENTER, buildClosedHappyArc, buildEye } from './geometry';

function coordinates(path: string): number[][] {
  return [...path.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map((match) => [
    Number(match[1]),
    Number(match[2]),
  ]);
}

describe('happy eye geometry', () => {
  it('shapes open happy eyes as a wide dome on a flat or slightly upward bottom edge', () => {
    const happy = shapeFor('happy', 'left');
    const eye = buildEye('left', happy);
    const neutral = buildEye('left', shapeFor('neutral', 'left'));

    const edgeAverage = (eye.outer.y + eye.inner.y) / 2;
    expect(eye.bottom).toBeLessThanOrEqual(edgeAverage + 4);
    expect(neutral.bottom).toBeGreaterThan(neutral.outer.y + 60);
    expect(eye.top).toBeLessThan(neutral.top);
    expect(eye.lashBand).toContain('C');
    expect(eye.upperLine).toContain('C');

    const lower = coordinates(eye.lowerLine);
    expect(lower[1]?.[1]).toBeLessThan(lower[0]?.[1] ?? 0);
  });

  it('builds symmetrical inverted-U closed happy arcs with upturned outer lash ticks', () => {
    const left = buildClosedHappyArc('left');
    const right = buildClosedHappyArc('right');
    const [leftStart, leftControl, leftEnd] = coordinates(left.arc);
    const [rightStart, rightControl, rightEnd] = coordinates(right.arc);

    expect(leftStart?.[1]).toBeGreaterThan(leftControl?.[1] ?? 0);
    expect(leftEnd?.[1]).toBe(leftStart?.[1]);
    expect(leftControl?.[0]).toBe(EYE_CENTER.x);
    expect(rightStart?.[0]).toBe(2 * EYE_CENTER.x - (leftStart?.[0] ?? 0));
    expect(rightEnd?.[0]).toBe(2 * EYE_CENTER.x - (leftEnd?.[0] ?? 0));
    expect(rightControl?.[1]).toBe(leftControl?.[1]);
    expect(rightStart?.[1]).toBe(leftStart?.[1]);

    expect(left.lashTicks).toHaveLength(2);
    expect(right.lashTicks).toHaveLength(2);
    for (const [side, ticks] of [
      ['left', left.lashTicks],
      ['right', right.lashTicks],
    ] as const) {
      const direction = side === 'left' ? -1 : 1;
      for (const tick of ticks) {
        const points = coordinates(tick);
        const first = points[0];
        const last = points[points.length - 1];
        expect(last?.[1]).toBeLessThan(first?.[1] ?? 0);
        expect(Math.sign((last?.[0] ?? 0) - (first?.[0] ?? 0))).toBe(direction);
      }
    }

    expect(coordinates(left.thickCenter)[0]?.[0]).toBeGreaterThan(leftStart?.[0] ?? 0);
    expect(coordinates(left.thickCenter).length).toBe(3);
  });
});
