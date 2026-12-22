import type { Gaze } from '../domain/types';

export type Gesture = 'tap' | 'long-press' | 'double-tap' | 'swipe';

export type PointerSample = {
  x: number;
  y: number;
  t: number;
};

export type GestureHandler = (gesture: Gesture, gaze: Gaze, durationMs: number) => void;

const LONG_PRESS_MS = 800;
const DOUBLE_TAP_MS = 320;
const SINGLE_TAP_DELAY_MS = 280;
const SWIPE_DISTANCE = 48;

export function gazeFromPoint(
  clientX: number,
  clientY: number,
  width: number,
  height: number,
): Gaze {
  if (width <= 0 || height <= 0) return { x: 0, y: 0 };
  const x = ((clientX / width) * 2 - 1) * 0.85;
  const y = ((clientY / height) * 2 - 1) * 0.65;
  return {
    x: Math.max(-1, Math.min(1, x)),
    y: Math.max(-1, Math.min(1, y)),
  };
}

export class GestureTracker {
  private downSample: PointerSample | null = null;
  private lastTapAt = 0;
  private pendingTap: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly onGesture: GestureHandler) {}

  down(sample: PointerSample): void {
    if (this.pendingTap) {
      clearTimeout(this.pendingTap);
      this.pendingTap = null;
    }
    this.downSample = sample;
  }

  up(sample: PointerSample, width: number, height: number): void {
    const start = this.downSample;
    this.downSample = null;
    if (!start) return;
    const durationMs = Math.max(0, sample.t - start.t);
    const gaze = gazeFromPoint(sample.x, sample.y, width, height);
    const distance = Math.hypot(sample.x - start.x, sample.y - start.y);

    if (durationMs >= LONG_PRESS_MS) {
      this.lastTapAt = 0;
      this.onGesture('long-press', gaze, durationMs);
      return;
    }
    if (distance >= SWIPE_DISTANCE) {
      this.lastTapAt = 0;
      this.onGesture('swipe', gaze, durationMs);
      return;
    }
    if (this.lastTapAt > 0 && sample.t - this.lastTapAt <= DOUBLE_TAP_MS) {
      this.lastTapAt = 0;
      this.onGesture('double-tap', gaze, durationMs);
      return;
    }
    this.lastTapAt = sample.t;
    this.pendingTap = setTimeout(() => {
      this.pendingTap = null;
      this.onGesture('tap', gaze, durationMs);
    }, SINGLE_TAP_DELAY_MS);
  }

  cancel(): void {
    this.downSample = null;
    if (this.pendingTap) {
      clearTimeout(this.pendingTap);
      this.pendingTap = null;
    }
  }

  dispose(): void {
    this.cancel();
    this.lastTapAt = 0;
  }
}
