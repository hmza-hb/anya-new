import type { PhysicalCommand } from '../actions/types';
import { validatePhysicalCommand } from '../actions/validate';
import { PRIORITY, ResourceArbiter } from '../behaviour/priorities';
import type { AudioPlayer } from '../media/AudioPlayer';
import { buildBeatActions, evaluateDance } from './choreography';
import { SongPlayer } from './SongPlayer';
import { SONGS, getSong } from './songs/registry';
import type { BeatAction, DanceFrame, SongDefinition } from './types';

type SongDirectorDeps = {
  player: SongPlayer;
  arbiter: ResourceArbiter;
  audio: Pick<AudioPlayer, 'stopOwner' | 'duck'>;
  sendPhysical: (command: PhysicalCommand) => void;
  onFrame: (frame: DanceFrame | null) => void;
};

const NECK_INTERVAL_MS = 125;
const END_TOLERANCE_MS = 8;

export class SongDirector {
  private active: SongDefinition | null = null;
  private actions: readonly BeatAction[] = [];
  private raf = 0;
  private generation = 0;
  private publishing = false;
  private endTimer: ReturnType<typeof setTimeout> | null = null;
  private lastNeckAt = 0;
  private readonly unsubscribeEnded: () => void;

  constructor(private readonly deps: SongDirectorDeps) {
    this.unsubscribeEnded = deps.player.onEnded(() => this.stop());
  }

  preload(): void {
    for (const song of SONGS) this.deps.player.preload(song);
  }

  unlock(): void {
    void this.deps.player.unlock();
  }

  get activeSongId(): string | null {
    return this.active?.id ?? null;
  }

  start(id: string): boolean {
    const song = getSong(id);
    if (!song) return false;
    this.stop();
    const taken = this.deps.arbiter.acquire('motion', 'song', PRIORITY.song);
    if (!taken.ok) return false;
    this.deps.audio.stopOwner('behaviour');
    this.deps.audio.duck(0.22);
    this.active = song;
    this.actions = buildBeatActions(song);
    const token = ++this.generation;
    // Synchronous start from the preloaded AudioBuffer on the click gesture.
    if (this.deps.player.play(song)) {
      this.begin(song, token);
    } else {
      // Very early press before preload finished: wait for decode so the
      // animation clock and audio clock always start together.
      void this.deps.player.whenReady(song).then(() => {
        if (this.active !== song || token !== this.generation) return;
        if (this.deps.player.play(song)) this.begin(song, token);
        else this.stop();
      });
    }
    return true;
  }

  private begin(song: SongDefinition, token: number): void {
    this.publishing = true;
    this.deps.onFrame(evaluateDance(song, 0, 0, this.actions));
    this.lastNeckAt = 0;
    this.tick(performance.now(), token);
    // Failsafe for browsers that throttle rAF or omit AudioBufferSourceNode.onended.
    this.endTimer = setTimeout(() => {
      if (this.active === song && token === this.generation) this.stop();
    }, song.durationMs + 1500);
  }

  stop(): void {
    this.generation += 1;
    const wasPublishing = this.publishing;
    const wasActive = this.active !== null;
    this.publishing = false;
    this.active = null;
    this.actions = [];
    if (this.endTimer) clearTimeout(this.endTimer);
    this.endTimer = null;
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.deps.player.stop();
    if (wasActive) {
      this.deps.arbiter.release('motion', 'song');
      this.deps.audio.duck(1);
      const neutral = validatePhysicalCommand({ type: 'neck', yaw: 0, pitch: 0, ms: 400 });
      if (neutral) this.deps.sendPhysical(neutral);
    }
    if (wasPublishing) {
      // Always hand the face back to the normal renderer, even if the audio
      // ended through a path that did not run tick().
      this.deps.onFrame(null);
    }
  }

  dispose(): void {
    this.stop();
    this.unsubscribeEnded();
  }

  private tick = (now: number, token: number): void => {
    const song = this.active;
    if (!song || token !== this.generation) return;
    const endMs = Math.min(song.durationMs, this.deps.player.durationMs || song.durationMs);
    const timeMs = Math.min(endMs, this.deps.player.timeMs);
    const frame = evaluateDance(song, timeMs, this.deps.player.energy, this.actions);
    this.deps.onFrame(frame);
    if (now - this.lastNeckAt >= NECK_INTERVAL_MS) {
      this.lastNeckAt = now;
      const command = validatePhysicalCommand({
        type: 'neck',
        yaw: Math.round(frame.head.yaw * 1.25),
        pitch: Math.round(frame.head.pitch * 1.15),
        ms: 175,
      });
      if (command) this.deps.sendPhysical(command);
    }
    if (timeMs >= endMs - END_TOLERANCE_MS) {
      this.stop();
      return;
    }
    if (typeof requestAnimationFrame === 'function') {
      this.raf = requestAnimationFrame((next) => this.tick(next, token));
    }
  };
}
