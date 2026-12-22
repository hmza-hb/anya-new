import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gazeFromPoint, GestureTracker } from './touch';

describe('gazeFromPoint', () => {
  it('maps a point to a bounded gaze', () => {
    expect(gazeFromPoint(500, 250, 1000, 500)).toEqual({ x: 0, y: 0 });
    expect(gazeFromPoint(0, 0, 1000, 500)).toEqual({ x: -0.85, y: -0.65 });
    expect(gazeFromPoint(1000, 500, 1000, 500)).toEqual({ x: 0.85, y: 0.65 });
    expect(gazeFromPoint(2000, 1000, 1000, 500)).toEqual({ x: 1, y: 1 });
    expect(gazeFromPoint(10, 10, 0, 0)).toEqual({ x: 0, y: 0 });
  });
});

describe('GestureTracker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('emits a tap after the double-tap window', () => {
    const onGesture = vi.fn();
    const tracker = new GestureTracker(onGesture);
    tracker.down({ x: 100, y: 100, t: 0 });
    tracker.up({ x: 102, y: 101, t: 90 }, 1000, 500);
    expect(onGesture).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(onGesture).toHaveBeenCalledTimes(1);
    expect(onGesture.mock.calls[0]?.[0]).toBe('tap');
  });

  it('emits double-tap without emitting a single tap', () => {
    const onGesture = vi.fn();
    const tracker = new GestureTracker(onGesture);
    tracker.down({ x: 100, y: 100, t: 0 });
    tracker.up({ x: 100, y: 100, t: 80 }, 1000, 500);
    tracker.down({ x: 100, y: 100, t: 160 });
    tracker.up({ x: 100, y: 100, t: 240 }, 1000, 500);
    vi.advanceTimersByTime(400);
    expect(onGesture).toHaveBeenCalledTimes(1);
    expect(onGesture.mock.calls[0]?.[0]).toBe('double-tap');
  });

  it('emits long-press and swipe', () => {
    const onGesture = vi.fn();
    const tracker = new GestureTracker(onGesture);
    tracker.down({ x: 100, y: 100, t: 0 });
    tracker.up({ x: 100, y: 100, t: 900 }, 1000, 500);
    expect(onGesture.mock.calls[0]?.[0]).toBe('long-press');

    tracker.down({ x: 100, y: 100, t: 1000 });
    tracker.up({ x: 200, y: 100, t: 1100 }, 1000, 500);
    expect(onGesture.mock.calls[1]?.[0]).toBe('swipe');
  });
});
