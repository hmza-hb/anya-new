import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AnticipationOutput } from '../perception/types';
import { BehaviourEngine, type FaceState } from './BehaviourEngine';
import { PRIORITY, ResourceArbiter } from './priorities';

function harness() {
  let now = 1_000_000;
  const arbiter = new ResourceArbiter();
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
    audio: {
      play: vi.fn(async () => ({ ok: true as const })),
      stopOwner: vi.fn(),
      stopAll: vi.fn(),
      onEnded: vi.fn(),
    },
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
    allowAutonomousNeck: true,
    attentionAfterMs: 10_000_000,
    sleepAfterMs: 10_000_000,
    expressiveness: 1,
    schedule: [],
  });
  return {
    engine,
    arbiter,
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
  };
}

function output(patch: Partial<AnticipationOutput> = {}): AnticipationOutput {
  return {
    phase: 'notice',
    gaze: { x: 0.6, y: -0.2 },
    neck: null,
    approaching: false,
    closeness: 0.4,
    notice: true,
    ...patch,
  };
}

describe('perception-driven anticipation', () => {
  afterEach(() => vi.useRealTimers());

  it('moves eyes on notice and head only on the turn command', () => {
    vi.useFakeTimers();
    const h = harness();
    h.engine.perception(output({ phase: 'notice', gaze: { x: 0.55, y: 0 }, neck: null }));
    expect(h.face.gaze.x).toBe(0.55);
    expect(h.sent).toHaveLength(0);

    h.engine.perception(output({ phase: 'turn', neck: { yaw: 9, pitch: -2, ms: 220 } }));
    expect(h.sent).toEqual([{ type: 'neck', yaw: 9, pitch: -2, ms: 220 }]);
    expect(h.arbiter.holder('motion')).toBe('anticipation');
    vi.advanceTimersByTime(400);
    expect(h.arbiter.holder('motion')).toBeNull();
  });

  it('does not let idle gaze wandering interrupt a tracked person', () => {
    const h = harness();
    h.engine.perception(output({ gaze: { x: -0.7, y: 0.2 } }));
    for (let i = 0; i < 100; i += 1) {
      h.advance(55);
      h.engine.perception(output({ gaze: { x: -0.7, y: 0.2 } }));
    }
    expect(h.face.gaze).toEqual({ x: -0.7, y: 0.2 });
  });

  it('suppresses perception while estopped, in manual mode, or on voice', () => {
    const h = harness();
    h.engine.estop();
    h.engine.perception(output({ gaze: { x: 0.8, y: 0 }, neck: { yaw: 12, pitch: 0, ms: 220 } }));
    expect(h.face.gaze).toEqual({ x: 0, y: 0.35 });
    expect(h.sent.filter((c) => (c as { type: string }).type === 'neck')).toHaveLength(0);

    h.engine.clearEstop();
    h.engine.setManual(true);
    h.engine.perception(output({ gaze: { x: 0.8, y: 0 }, neck: { yaw: 12, pitch: 0, ms: 220 } }));
    expect(h.face.gaze).toEqual({ x: 0, y: 0 });

    h.engine.setManual(false);
    h.engine.setVoice('speaking');
    h.engine.perception(output({ gaze: { x: 0.8, y: 0 }, neck: { yaw: 12, pitch: 0, ms: 220 } }));
    expect(h.face.gaze).not.toEqual({ x: 0.8, y: 0 });
    expect(h.sent.filter((c) => (c as { type: string }).type === 'neck')).toHaveLength(0);
  });

  it('yields the neck to a song in progress', () => {
    const h = harness();
    expect(h.arbiter.acquire('motion', 'song', PRIORITY.song).ok).toBe(true);
    h.engine.perception(output({ phase: 'turn', neck: { yaw: 12, pitch: 0, ms: 220 } }));
    expect(h.sent).toHaveLength(0);
    expect(h.arbiter.holder('motion')).toBe('song');
  });

  it('wakes on an approaching person and looks curious', () => {
    const h = harness();
    h.advance(11_000_000);
    expect(h.face.activity).toBe('sleeping');
    h.engine.perception(output({ approaching: true, closeness: 0.7, gaze: { x: 0.2, y: -0.1 } }));
    expect(h.face.activity).toBe('idle');
    expect(h.face.expression).toBe('curious');
    expect(h.face.gaze).toEqual({ x: 0.2, y: -0.1 });
  });
});
