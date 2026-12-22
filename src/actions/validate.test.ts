import { describe, expect, it } from 'vitest';
import { validateAction, validatePhysicalCommand } from './validate';

describe('validateAction', () => {
  it('accepts known expressions and rejects unknown ones', () => {
    expect(validateAction({ type: 'expression', expression: 'happy' }).ok).toBe(true);
    const invalid = validateAction({ type: 'expression', expression: 'furious' as never });
    expect(invalid.ok).toBe(false);
  });

  it('bounds gaze to -1..1', () => {
    expect(validateAction({ type: 'look', gaze: { x: 1, y: -1 } }).ok).toBe(true);
    expect(validateAction({ type: 'look', gaze: { x: 1.2, y: 0 } }).ok).toBe(false);
    expect(validateAction({ type: 'look', gaze: { x: Number.NaN, y: 0 } }).ok).toBe(false);
  });

  it('produces a validated physical command for neck actions', () => {
    const result = validateAction({ type: 'neck', yaw: 30, pitch: -10 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.physical).toEqual({ type: 'neck', yaw: 30, pitch: -10, ms: 480 });
    }
  });

  it('rejects neck and drive commands beyond hard limits', () => {
    expect(validateAction({ type: 'neck', yaw: 90, pitch: 0 }).ok).toBe(false);
    expect(validateAction({ type: 'neck', yaw: 0, pitch: 50 }).ok).toBe(false);
    expect(validateAction({ type: 'neck', yaw: 0, pitch: 0, ms: 60 }).ok).toBe(false);
    expect(validateAction({ type: 'move', linear: 0.9, angular: 0 }).ok).toBe(false);
    expect(validateAction({ type: 'move', linear: 0, angular: 2 }).ok).toBe(false);
    expect(validateAction({ type: 'move', linear: 0.2, angular: 0.2, ms: 5000 }).ok).toBe(false);
  });

  it('accepts library assets and dance routines only when known', () => {
    expect(validateAction({ type: 'sound', id: 'cute.chime' }).ok).toBe(true);
    expect(validateAction({ type: 'music', id: 'cute.chime' }).ok).toBe(false);
    expect(validateAction({ type: 'music', id: 'music.soft' }).ok).toBe(true);
    expect(validateAction({ type: 'dance', id: 'soft-sway' }).ok).toBe(true);
    expect(validateAction({ type: 'dance', id: 'breakdance' }).ok).toBe(false);
  });

  it('validates memories and manual mode', () => {
    expect(validateAction({ type: 'remember', content: '  likes music  ' }).ok).toBe(true);
    expect(validateAction({ type: 'remember', content: '   ' }).ok).toBe(false);
    expect(validateAction({ type: 'remember', content: 'x'.repeat(281) }).ok).toBe(false);
    expect(validateAction({ type: 'manual', enabled: 'yes' as never }).ok).toBe(false);
  });
});

describe('validatePhysicalCommand', () => {
  it('returns a clean copy of safe commands and rejects unsafe ones', () => {
    expect(validatePhysicalCommand({ type: 'estop' })).toEqual({ type: 'estop' });
    expect(validatePhysicalCommand({ type: 'neck', yaw: 10, pitch: 5, ms: 400 })).toEqual({
      type: 'neck',
      yaw: 10,
      pitch: 5,
      ms: 400,
    });
    expect(validatePhysicalCommand({ type: 'drive', linear: 0.2, angular: 0.5, ms: 300 })).toEqual({
      type: 'drive',
      linear: 0.2,
      angular: 0.5,
      ms: 300,
    });
    expect(validatePhysicalCommand({ type: 'drive', linear: 0.2, angular: 0.5, ms: 100 })).toBeNull();
    expect(validatePhysicalCommand({ type: 'neck', yaw: Number.POSITIVE_INFINITY, pitch: 0, ms: 300 })).toBeNull();
  });
});
