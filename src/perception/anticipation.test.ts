import { describe, expect, it } from 'vitest';
import { AnticipationController } from './anticipation';
import type { PerceptionObservation } from './types';

function obs(atMs: number, patch: Partial<PerceptionObservation> = {}): PerceptionObservation {
  return { atMs, person: null, hand: null, distanceCm: null, ...patch };
}

describe('AnticipationController', () => {
  it('notices with the eyes first, then turns the head with eased acceleration', () => {
    const controller = new AnticipationController();
    const person = { x: 0.8, y: 0.5, width: 0.24, height: 0.35, confidence: 0.95 };

    const first = controller.update(obs(0, { person }));
    expect(first.phase).toBe('notice');
    expect(first.notice).toBe(true);
    expect(first.gaze?.x).toBeGreaterThan(0.4);
    expect(first.neck).toBeNull();

    expect(controller.update(obs(200, { person })).neck).toBeNull();
    const early = controller.update(obs(480, { person })).neck;
    const mid = controller.update(obs(660, { person })).neck;
    const end = controller.update(obs(1000, { person })).neck;
    expect(early?.yaw).toBeGreaterThan(0);
    expect(mid!.yaw).toBeGreaterThan(early!.yaw);
    expect(end!.yaw).toBeGreaterThan(mid!.yaw);
    expect(end!.yaw).toBeLessThanOrEqual(18);
    // Eased curve: accelerates out of the notice pause and decelerates into the target.
    expect((early!.yaw - 0) / 160).toBeLessThan((mid!.yaw - early!.yaw) / 180);
    expect((mid!.yaw - early!.yaw) / 180).toBeGreaterThan((end!.yaw - mid!.yaw) / 340);
  });

  it('detects an approaching person from a growing face box', () => {
    const controller = new AnticipationController();
    controller.update(obs(0, { person: { x: 0.4, y: 0.5, width: 0.1, height: 0.15, confidence: 0.9 } }));
    const closer = controller.update(obs(200, { person: { x: 0.4, y: 0.5, width: 0.3, height: 0.45, confidence: 0.9 } }));
    expect(closer.approaching).toBe(true);
    expect(closer.closeness).toBeGreaterThan(0.4);
  });

  it('follows a pointing hand rather than the person box', () => {
    const controller = new AnticipationController();
    const out = controller.update(
      obs(0, {
        person: { x: 0.9, y: 0.5, width: 0.25, height: 0.35, confidence: 0.9 },
        hand: { x: 0.2, y: 0.3, dirX: -0.8, dirY: -0.5, confidence: 1 },
      }),
    );
    expect(out.gaze!.x).toBeLessThan(-0.5);
    expect(out.gaze!.y).toBeLessThan(-0.2);
  });

  it('holds briefly when detection drops, then recenters the head', () => {
    const controller = new AnticipationController();
    const person = { x: 0.85, y: 0.5, width: 0.25, height: 0.35, confidence: 0.9 };
    controller.update(obs(0, { person }));
    controller.update(obs(1000, { person }));
    const holding = controller.update(obs(1200));
    expect(holding.phase).toBe('holding');
    expect(holding.gaze).not.toBeNull();
    expect(holding.neck).toBeNull();

    const lost = controller.update(obs(2300));
    expect(lost.phase).toBe('idle');
    expect(lost.gaze).toBeNull();
    expect(lost.neck).toEqual({ yaw: 0, pitch: 0, ms: 500 });
  });

  it('announces anticipation from distance-only proximity sensors', () => {
    const controller = new AnticipationController();
    controller.update(obs(0, { distanceCm: 180 }));
    const near = controller.update(obs(300, { distanceCm: 60 }));
    expect(near.approaching).toBe(true);
    expect(near.closeness).toBeGreaterThan(0.5);
    expect(near.gaze).toEqual({ x: 0, y: -0.05 });
  });
});
