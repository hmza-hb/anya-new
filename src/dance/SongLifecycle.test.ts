import { afterEach, describe, expect, it, vi } from 'vitest';
import { ResourceArbiter } from '../behaviour/priorities';
import { SongDirector } from './SongDirector';
import { SongPlayer } from './SongPlayer';
import { SONGS } from './songs/registry';

function fakeAudio(durationSec: number) {
  const sources: Array<{
    buffer: AudioBuffer | null;
    onended: (() => void) | null;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  const context = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 0,
    destination: {},
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createGain: () => ({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }),
    createAnalyser: () => ({
      fftSize: 1024,
      frequencyBinCount: 512,
      smoothingTimeConstant: 0,
      connect: vi.fn(),
      getByteFrequencyData: (data: Uint8Array) => data.fill(40),
    }),
    createBufferSource: () => {
      const source = {
        buffer: null as AudioBuffer | null,
        onended: null as (() => void) | null,
        connect: vi.fn(),
        start: vi.fn(() => {
          source.buffer = buffer;
        }),
        stop: vi.fn(),
        disconnect: vi.fn(),
      };
      sources.push(source);
      return source;
    },
    decodeAudioData: vi.fn(async () => buffer),
  };
  const buffer = { duration: durationSec } as AudioBuffer;
  vi.stubGlobal('AudioContext', function AudioContext() {
    return context;
  });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));

  let rafCallbacks: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    rafCallbacks.push(cb);
    return rafCallbacks.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    rafCallbacks = [];
  });

  return {
    context,
    sources,
    step(dtSec: number, fireOnEnded = true) {
      context.currentTime += dtSec;
      const pending = rafCallbacks;
      rafCallbacks = [];
      for (const cb of pending) cb(context.currentTime * 1000);
      const source = sources.at(-1);
      if (fireOnEnded && source?.onended && context.currentTime >= durationSec) {
        source.onended();
      }
    },
    staleFrames() {
      const pending = rafCallbacks;
      rafCallbacks = [];
      for (const cb of pending) cb(context.currentTime * 1000);
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('full song lifecycle', () => {
  for (const song of SONGS) {
    it(`${song.id} clears the dance face at the decoded audio end`, async () => {
      const durationSec = song.durationMs / 1000;
      const audio = fakeAudio(durationSec);
      const player = new SongPlayer();
      const arbiter = new ResourceArbiter();
      const frames: Array<string | null> = [];
      const director = new SongDirector({
        player,
        arbiter,
        audio: { stopOwner: vi.fn(), duck: vi.fn() },
        sendPhysical: vi.fn(),
        onFrame: (frame) => frames.push(frame?.songId ?? null),
      });
      player.preload(song);
      await vi.waitFor(() => expect(player.play(song)).toBe(true));
      director.start(song.id);

      for (let t = 0; t < durationSec + 1; t += 0.016) audio.step(0.016);

      expect(frames.at(-1)).toBeNull();
      expect(frames.filter((id) => id === null)).toHaveLength(1);
      expect(director.activeSongId).toBeNull();
      expect(arbiter.holder('motion')).toBeNull();
      director.dispose();
    });
  }

  it('returns to the original face even if decoded audio is shorter than the cue sheet', async () => {
    // Chrome can report the MP3 container duration rather than the padded PCM
    // length, e.g. 51.013s for bumblebee.mpeg whose cue sheet is 51.043s.
    const song = SONGS.find((entry) => entry.id === 'bumblebee')!;
    const audio = fakeAudio(51.013);
    const player = new SongPlayer();
    const arbiter = new ResourceArbiter();
    const frames: Array<string | null> = [];
    const director = new SongDirector({
      player,
      arbiter,
      audio: { stopOwner: vi.fn(), duck: vi.fn() },
      sendPhysical: vi.fn(),
      onFrame: (frame) => frames.push(frame?.songId ?? null),
    });
    player.preload(song);
    await vi.waitFor(() => expect(player.play(song)).toBe(true));
    director.start(song.id);

    // No onended events at all: the playback clock must terminate the dance.
    for (let t = 0; t < 52; t += 0.016) audio.step(0.016, false);
    expect(frames.at(-1)).toBeNull();
    expect(frames.filter((id) => id === null)).toHaveLength(1);
    audio.staleFrames();
    expect(frames.at(-1)).toBeNull();
    director.dispose();
  });

  it('ignores stale animation frames after the song was stopped', async () => {
    const song = SONGS[0]!;
    const audio = fakeAudio(song.durationMs / 1000);
    const player = new SongPlayer();
    const frames: Array<string | null> = [];
    const director = new SongDirector({
      player,
      arbiter: new ResourceArbiter(),
      audio: { stopOwner: vi.fn(), duck: vi.fn() },
      sendPhysical: vi.fn(),
      onFrame: (frame) => frames.push(frame?.songId ?? null),
    });
    player.preload(song);
    await vi.waitFor(() => expect(player.play(song)).toBe(true));
    director.start(song.id);
    audio.step(0.016, false);
    director.stop();
    audio.staleFrames();
    expect(frames.at(-1)).toBeNull();
    director.dispose();
  });
});
