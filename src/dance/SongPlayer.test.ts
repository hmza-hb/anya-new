import { afterEach, describe, expect, it, vi } from 'vitest';
import { SongPlayer } from './SongPlayer';
import { TRY_EVERYTHING } from './songs/tryEverything';

type FakeSource = {
  buffer: AudioBuffer | null;
  connect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
};

function installAudioStub() {
  const sources: FakeSource[] = [];
  let now = 0;
  const context = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => {
      context.state = 'running';
    }),
    close: vi.fn(async () => {}),
    createGain: () => ({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }),
    createAnalyser: () => ({
      fftSize: 1024,
      frequencyBinCount: 512,
      smoothingTimeConstant: 0,
      connect: vi.fn(),
      getByteFrequencyData: (data: Uint8Array) => data.fill(90),
    }),
    createBufferSource: () => {
      const source: FakeSource = {
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(() => {
          source.buffer = buffer;
        }),
        stop: vi.fn(),
        disconnect: vi.fn(),
        onended: null,
      };
      sources.push(source);
      return source;
    },
    decodeAudioData: vi.fn(async () => buffer),
  };
  const buffer = { duration: TRY_EVERYTHING.durationMs / 1000 } as AudioBuffer;
  vi.stubGlobal('AudioContext', function AudioContext() {
    return context;
  });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));
  return {
    context,
    sources,
    advance(seconds: number) {
      now += seconds;
      context.currentTime = now;
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('SongPlayer', () => {
  it('starts preloaded audio synchronously with a single continuous source', async () => {
    const audio = installAudioStub();
    const player = new SongPlayer();
    player.preload(TRY_EVERYTHING);
    await vi.waitFor(() => expect(audio.context.decodeAudioData).toHaveBeenCalled());

    expect(player.play(TRY_EVERYTHING)).toBe(true);
    expect(audio.sources).toHaveLength(1);
    expect(audio.sources[0]?.start).toHaveBeenCalledTimes(1);
    expect(player.isReady).toBe(true);

    audio.advance(42.5);
    expect(player.timeMs).toBeCloseTo(42_500, 1);
    expect(player.energy).toBeGreaterThan(0);

    // No additional sources are created while playing: audio cannot restart or stop mid-song.
    audio.advance(55);
    expect(audio.sources).toHaveLength(1);
    expect(audio.sources[0]?.stop).not.toHaveBeenCalled();
    player.dispose();
  });

  it('notifies once when the song reaches its end', async () => {
    const audio = installAudioStub();
    const player = new SongPlayer();
    const onEnded = vi.fn();
    player.onEnded(onEnded);
    player.preload(TRY_EVERYTHING);
    await vi.waitFor(() => expect(audio.context.decodeAudioData).toHaveBeenCalled());
    player.play(TRY_EVERYTHING);

    audio.sources[0]?.onended?.();
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(player.isReady).toBe(false);
    player.dispose();
  });

  it('stops playback cleanly when interrupted', async () => {
    const audio = installAudioStub();
    const player = new SongPlayer();
    player.preload(TRY_EVERYTHING);
    await vi.waitFor(() => expect(audio.context.decodeAudioData).toHaveBeenCalled());
    player.play(TRY_EVERYTHING);
    player.stop();
    expect(audio.sources[0]?.stop).toHaveBeenCalledTimes(1);
    expect(player.isReady).toBe(false);
    player.dispose();
  });
});
