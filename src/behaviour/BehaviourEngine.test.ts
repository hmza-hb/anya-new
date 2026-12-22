import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ResourceArbiter } from './priorities';
import { BehaviourEngine, type FaceState } from './BehaviourEngine';

function harness() {
  let now = 1_000_000;
  const arbiter = new ResourceArbiter();
  const ended = new Map<string, () => void>();
  const audio = {
    play: vi.fn(async () => ({ ok: true as const })),
    stopOwner: vi.fn(),
    stopAll: vi.fn(),
    onEnded: vi.fn((owner: string, callback: () => void) => {
      ended.set(owner, callback);
    }),
  };
  const sent: unknown[] = [];
  let face: FaceState = {
    expression: 'neutral',
    gaze: { x: 0, y: 0 },
    speaking: false,
    estop: false,
    mode: 'character',
    activity: 'idle',
  };
  const engine = new BehaviourEngine({
    arbiter,
    audio,
    sendPhysical: (command) => sent.push(command),
    onFace: (next) => {
      face = next;
    },
    now: () => now,
    random: () => 0.2,
  });
  engine.configure({
    idleSounds: false,
    autonomousDance: false,
    allowAutonomousNeck: false,
    attentionAfterMs: 10_000_000,
    sleepAfterMs: 10_000_000,
    expressiveness: 0,
    schedule: [],
  });
  return {
    engine,
    arbiter,
    audio,
    sent,
    get face() {
      return face;
    },
    get now() {
      return now;
    },
    advance(ms: number) {
      now += ms;
      engine.tick(now);
    },
    finishAudio(owner: string) {
      ended.get(owner)?.();
    },
  };
}

describe('BehaviourEngine', () => {
  let h: ReturnType<typeof harness>;
  beforeEach(() => {
    h = harness();
    vi.useRealTimers();
  });

  it('prioritizes estop over everything and clears on short tap', () => {
    h.engine.setVoice('speaking');
    expect(h.engine.admit({ type: 'estop' })).toEqual({ ok: true });
    expect(h.face.estop).toBe(true);
    expect(h.face.expression).toBe('sleepy');
    expect(h.sent).toContainEqual({ type: 'estop' });
    expect(h.engine.admit({ type: 'expression', expression: 'happy' })).toEqual({
      ok: false,
      reason: 'estop',
    });
    expect(h.arbiter.isLocked).toBe(true);
    h.engine.pointer('down', { x: 0, y: 0 }, 0);
    h.engine.pointer('up', { x: 0, y: 0 }, 120);
    expect(h.face.estop).toBe(false);
    expect(h.arbiter.isLocked).toBe(false);
  });

  it('gives manual control priority over autonomous behaviour and physical actions', () => {
    h.engine.setManual(true);
    expect(h.face.activity).toBe('manual');
    expect(h.engine.admit({ type: 'neck', yaw: 10, pitch: 0 })).toEqual({
      ok: false,
      reason: 'manual',
    });
    expect(h.engine.admit({ type: 'estop' })).toEqual({ ok: true });
  });

  it('validates and dispatches physical actions then releases motion ownership', () => {
    vi.useFakeTimers();
    h.engine.setVoice('speaking');
    expect(h.engine.admit({ type: 'neck', yaw: 20, pitch: -5, ms: 300 })).toEqual({ ok: true });
    expect(h.sent).toEqual([{ type: 'neck', yaw: 20, pitch: -5, ms: 300 }]);
    expect(h.arbiter.holder('motion')).toBe('conversation');
    expect(h.engine.admit({ type: 'move', linear: 5, angular: 0 })).toEqual({
      ok: false,
      reason: 'linear_out_of_range',
    });
    vi.advanceTimersByTime(320);
    expect(h.arbiter.holder('motion')).toBeNull();
  });

  it('prevents overlapping dances and stops audio when dance ends', () => {
    expect(h.engine.admit({ type: 'dance', id: 'soft-sway' })).toEqual({ ok: true });
    expect(h.face.activity).toBe('dancing');
    expect(h.audio.play).toHaveBeenCalledWith({ assetId: 'dance.soft', owner: 'performance', loop: true });
    expect(h.engine.admit({ type: 'dance', id: 'little-bounce' })).toEqual({
      ok: false,
      reason: 'dance_busy',
    });
    h.advance(12_500);
    expect(h.face.activity).toBe('idle');
    expect(h.audio.stopOwner).toHaveBeenCalledWith('performance');
  });

  it('tracks conversation phase and releases audio when voice ends', () => {
    h.engine.setVoice('speaking');
    expect(h.face.mode).toBe('conversation');
    expect(h.face.speaking).toBe(true);
    expect(h.arbiter.holder('audio')).toBe('conversation');
    h.engine.setVoice('off');
    expect(h.face.speaking).toBe(false);
    expect(h.arbiter.holder('audio')).toBeNull();
    expect(h.audio.stopOwner).toHaveBeenCalledWith('conversation');
  });
});
