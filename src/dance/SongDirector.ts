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

export class SongDirector {
  private active: SongDefinition | null = null;
  private actions: readonly BeatAction[] = [];
  private raf = 0;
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
    // Synchronous start from the preloaded AudioBuffer on the click gesture.
    if (this.deps.player.play(song)) {
      this.begin(song);
    } else {
      // Very early press before preload finished: wait for decode so the
      // animation clock and audio clock always start together.
      void this.deps.player.whenReady(song).then(() => {
        if (this.active !== song) return;
        if (this.deps.player.play(song)) this.begin(song);
        else this.stop();
      });
    }
    return true;
  }

  private begin(song: SongDefinition): void {
    this.deps.onFrame(evaluateDance(song, 0, 0, this.actions));
    this.lastNeckAt = 0;
    this.tick(performance.now());
  }

  stop(): void {
    const wasActive = this.active;
    this.active = null;
    this.actions = [];
    if (this.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.deps.player.stop();
    if (wasActive) {
      this.deps.arbiter.release('motion', 'song');
      this.deps.audio.duck(1);
      const neutral = validatePhysicalCommand({ type: 'neck', yaw: 0, pitch: 0, ms: 400 });
      if (neutral) this.deps.sendPhysical(neutral);
      this.deps.onFrame(null);
    }
  }

  dispose(): void {
    this.stop();
    this.unsubscribeEnded();
  }

  private tick = (now: number): void => {
    const song = this.active;
    if (!song) return;
    const timeMs = Math.min(song.durationMs, this.deps.player.timeMs);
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
    if (timeMs >= song.durationMs) {
      this.stop();
      return;
    }
    if (typeof requestAnimationFrame === 'function') {
      this.raf = requestAnimationFrame(this.tick);
    }
  };
}
