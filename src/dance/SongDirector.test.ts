import { describe, expect, it, vi } from 'vitest';
import type { PhysicalCommand } from '../actions/types';
import { ResourceArbiter } from '../behaviour/priorities';
import { SongDirector } from './SongDirector';
import type { SongPlayer } from './SongPlayer';
import { TRY_EVERYTHING } from './songs/tryEverything';
import type { DanceFrame } from './types';

function setup() {
  const arbiter = new ResourceArbiter();
  const ended = new Set<() => void>();
  const player = {
    onEnded: (listener: () => void) => {
      ended.add(listener);
      return () => ended.delete(listener);
    },
    preload: vi.fn(),
    unlock: vi.fn(),
    whenReady: vi.fn(async () => true),
    play: vi.fn(() => true),
    stop: vi.fn(),
    timeMs: 0,
    durationMs: 0,
    energy: 0,
  } as unknown as SongPlayer & { play: ReturnType<typeof vi.fn>; timeMs: number };
  const audio = { stopOwner: vi.fn(), duck: vi.fn() };
  const physical: PhysicalCommand[] = [];
  const frames: (DanceFrame | null)[] = [];
  const director = new SongDirector({
    player,
    arbiter,
    audio,
    sendPhysical: (command) => physical.push(command),
    onFrame: (frame) => frames.push(frame),
  });
  return { director, player, arbiter, audio, physical, frames, ended };
}

describe('SongDirector', () => {
  it('starts a song synchronously, publishes dance frames, and sends validated neck motion', () => {
    const { director, player, arbiter, audio, physical, frames } = setup();
    expect(director.start('try-again')).toBe(true);
    expect(player.play).toHaveBeenCalledWith(TRY_EVERYTHING);
    expect(arbiter.holder('motion')).toBe('song');
    expect(audio.stopOwner).toHaveBeenCalledWith('behaviour');
    expect(audio.duck).toHaveBeenCalledWith(0.22);
    expect(frames[0]?.eyes.closedArc).toBeGreaterThan(0.8);
    expect(physical[0]?.type).toBe('neck');
    expect(physical.every((command) => command.type === 'neck' && Math.abs(command.yaw) <= 75 && command.pitch >= -35 && command.pitch <= 40)).toBe(true);
    director.stop();
    expect(physical.at(-1)).toEqual({ type: 'neck', yaw: 0, pitch: 0, ms: 400 });
    director.dispose();
  });

  it('releases motion, restores volume, stops audio, and clears the face when stopped', () => {
    const { director, player, arbiter, audio, frames } = setup();
    director.start('bumblebee');
    director.stop();
    expect(player.stop).toHaveBeenCalled();
    expect(arbiter.holder('motion')).toBeNull();
    expect(audio.duck).toHaveBeenLastCalledWith(1);
    expect(frames.at(-1)).toBeNull();
    director.dispose();
  });

  it('stops automatically when the audio ends', () => {
    const { director, player, arbiter, ended, frames } = setup();
    director.start('try-again');
    for (const listener of ended) listener();
    expect(player.stop).toHaveBeenCalled();
    expect(arbiter.holder('motion')).toBeNull();
    expect(frames.at(-1)).toBeNull();
    director.dispose();
  });

  it('refuses unknown songs and estop lockout', () => {
    const { director, arbiter } = setup();
    expect(director.start('unknown')).toBe(false);
    arbiter.lockout();
    expect(director.start('try-again')).toBe(false);
    director.dispose();
  });

  it('waits for decode before starting frames if pressed before preload completes', async () => {
    const { director, player, frames, ended } = setup();
    player.play.mockReturnValueOnce(false).mockReturnValueOnce(true);
    expect(director.start('try-again')).toBe(true);
    expect(frames).toHaveLength(0);
    for (const listener of ended) listener(); // stop should cancel the pending start
    await Promise.resolve();
    expect(player.play).toHaveBeenCalledTimes(1);
    director.dispose();
  });

  it('preloads all three songs', () => {
    const { director, player } = setup();
    director.preload();
    expect(player.preload).toHaveBeenCalledTimes(3);
    director.dispose();
  });
});
