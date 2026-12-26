import type { Action, PhysicalCommand } from '../actions/types';
import { isPhysical, validateAction, validatePhysicalCommand } from '../actions/validate';
import type { Activity, AppMode, Expression, Gaze } from '../domain/types';
import type { AudioPlayer } from '../media/AudioPlayer';
import { soundForEmotion } from '../face/library/registry';
import { pickRandom } from '../media/registry';
import type { AnticipationOutput } from '../perception/types';
import { DEFAULT_BEHAVIOUR, inSleepWindow, type BehaviourConfig, type ScheduleEntry } from './config';
import { PRIORITY, ResourceArbiter } from './priorities';
import { getRoutine } from './routines';

export type VoicePhase = 'off' | 'listening' | 'thinking' | 'speaking';

export type FaceState = {
  expression: Expression;
  gaze: Gaze;
  speaking: boolean;
  estop: boolean;
  mode: AppMode;
  activity: Activity;
};

type DanceRun = {
  id: string;
  started: number;
  step: number;
  allowDrive: boolean;
  silent: boolean;
};

type EngineDeps = {
  arbiter: ResourceArbiter;
  audio: Pick<AudioPlayer, 'play' | 'stopOwner' | 'stopAll' | 'onEnded'>;
  sendPhysical: (command: PhysicalCommand) => void;
  onFace: (face: FaceState) => void;
  onRemember?: (content: string) => void;
  random?: () => number;
  now?: () => number;
};

const GAZES: readonly Gaze[] = [
  { x: -0.7, y: 0.05 },
  { x: 0.7, y: 0 },
  { x: 0, y: -0.45 },
  { x: 0, y: 0.4 },
  { x: -0.25, y: -0.15 },
  { x: 0.3, y: 0.1 },
  { x: 0, y: 0 },
];

export class BehaviourEngine {
  private config: BehaviourConfig = { ...DEFAULT_BEHAVIOUR, schedule: [] };
  private expression: Expression = 'neutral';
  private gaze: Gaze = { x: 0, y: 0 };
  private speaking = false;
  private estopped = false;
  private manual = false;
  private voice: VoicePhase = 'off';
  private mode: AppMode = 'character';
  private activity: Activity = 'idle';
  private holdUntil = 0;
  private lastInteraction = 0;
  private greeted = false;
  private dance: DanceRun | null = null;
  private firedSchedule = new Set<string>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private motionReleases = new Map<string, ReturnType<typeof setTimeout>>();
  private lastPublished: FaceState | null = null;
  private lastPerceptionAtMs = Number.NEGATIVE_INFINITY;
  private next = { look: 0, expression: 0, sound: 0, attention: 0, dance: 0 };
  private readonly random: () => number;
  private readonly clock: () => number;

  constructor(private readonly deps: EngineDeps) {
    this.random = deps.random ?? Math.random;
    this.clock = deps.now ?? Date.now;
    const now = this.clock();
    this.lastInteraction = now;
    this.next = {
      look: now + 2500,
      expression: now + 14000,
      sound: now + 22000,
      attention: now + this.config.attentionAfterMs,
      dance: now + this.config.danceEveryMs,
    };
    this.deps.audio.onEnded('behaviour', () => {
      this.deps.arbiter.release('audio', 'behaviour');
    });
  }

  start(): void {
    this.stop();
    this.timer = setInterval(() => this.tick(this.clock()), 200);
    this.tick(this.clock());
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const timer of this.motionReleases.values()) clearTimeout(timer);
    this.motionReleases.clear();
  }

  configure(patch: Partial<BehaviourConfig>): void {
    this.config = {
      ...this.config,
      ...patch,
      schedule: patch.schedule ?? this.config.schedule,
    };
  }

  get face(): FaceState {
    return {
      expression: this.expression,
      gaze: this.gaze,
      speaking: this.speaking,
      estop: this.estopped,
      mode: this.mode,
      activity: this.activity,
    };
  }

  pointer(kind: 'down' | 'up', gaze: Gaze, durationMs: number, now = this.clock()): void {
    if (kind === 'up' && this.estopped) {
      if (durationMs < 800) this.clearEstop(now);
      return;
    }
    if (kind === 'up' && durationMs >= 800) {
      this.estop();
      return;
    }
    if (this.estopped) return;
    this.lastInteraction = now;
    this.gaze = gaze;
    if (kind === 'down') {
      this.expression = 'curious';
      this.holdUntil = now + 800;
      this.activity = 'reacting';
    } else {
      this.expression = 'happy';
      this.holdUntil = now + 1100;
      this.activity = 'reacting';
      this.maybeGreet();
    }
    this.publish();
  }

  /**
   * Eyes-first, head-second reaction to human perception. observations arrive
   * continuously, so this only publishes when the gaze actually moves.
   */
  perception(output: AnticipationOutput, now = this.clock()): void {
    if (this.estopped || this.manual || this.voice !== 'off' || this.dance) return;
    if (output.approaching || output.closeness >= 0.55) {
      // Someone coming close wakes Anya and holds off the idle sleep timer.
      this.lastInteraction = now;
      if (this.activity === 'sleeping') {
        this.activity = 'idle';
        this.mode = 'character';
      }
    }
    if (this.isAsleep(now)) return;
    if (this.activity === 'reacting' && now < this.holdUntil) return;
    this.lastPerceptionAtMs = now;

    if (output.gaze) {
      this.gaze = output.gaze;
      if (output.approaching) {
        this.expression = 'curious';
        this.holdUntil = now + 900;
      }
      this.publish();
    }
    if (output.neck && this.config.allowAutonomousNeck) {
      const taken = this.deps.arbiter.acquire('motion', 'anticipation', PRIORITY.anticipation);
      if (taken.ok) {
        this.dispatchPhysical({ type: 'neck', ...output.neck });
        this.scheduleMotionRelease('anticipation', output.neck.ms + 140);
      }
    }
  }

  setVoice(phase: VoicePhase, now = this.clock()): void {
    if (this.estopped && phase !== 'off') return;
    this.voice = phase;
    if (phase === 'off') {
      this.deps.audio.stopOwner('conversation');
      this.deps.arbiter.release('audio', 'conversation');
      this.speaking = false;
    } else {
      this.lastInteraction = now;
      if (this.dance && !this.dance.silent) this.endDance();
      const taken = this.deps.arbiter.acquire('audio', 'conversation', PRIORITY.conversation);
      if (taken.ok && taken.displaced) this.deps.audio.stopOwner(taken.displaced);
      this.speaking = phase === 'speaking';
    }
    this.tick(now);
  }

  estop(): void {
    this.estopped = true;
    this.dance = null;
    for (const timer of this.motionReleases.values()) clearTimeout(timer);
    this.motionReleases.clear();
    this.voice = 'off';
    this.manual = false;
    this.speaking = false;
    this.expression = 'sleepy';
    this.gaze = { x: 0, y: 0.35 };
    this.mode = 'character';
    this.activity = 'idle';
    this.deps.audio.stopAll();
    this.deps.arbiter.lockout();
    this.dispatchPhysical({ type: 'estop' });
    this.publish();
  }

  clearEstop(now = this.clock()): void {
    if (!this.estopped) return;
    this.estopped = false;
    this.deps.arbiter.unlock();
    this.lastInteraction = now;
    this.expression = 'neutral';
    this.gaze = { x: 0, y: 0 };
    this.activity = 'idle';
    this.publish();
  }

  setManual(enabled: boolean): void {
    if (this.estopped) return;
    this.manual = enabled;
    if (enabled) {
      if (this.dance) this.endDance();
      this.deps.audio.stopOwner('behaviour');
      this.deps.audio.stopOwner('performance');
      this.deps.arbiter.release('audio', 'behaviour');
      this.deps.arbiter.release('audio', 'performance');
      this.deps.arbiter.release('motion', 'behaviour');
      this.deps.arbiter.release('motion', 'performance');
      this.deps.arbiter.acquire('motion', 'manual', PRIORITY.manual);
      this.activity = 'manual';
      this.mode = 'character';
    } else {
      this.deps.arbiter.release('motion', 'manual');
      this.activity = 'idle';
    }
    this.publish();
  }

  requestDance(id: string, allowDrive: boolean): boolean {
    return this.beginDance(id, allowDrive);
  }

  admit(action: Action): { ok: true } | { ok: false; reason: string } {
    const valid = validateAction(action);
    if (!valid.ok) return valid;
    const checked = valid.action;
    if (this.estopped && checked.type !== 'estop') return { ok: false, reason: 'estop' };
    if (checked.type === 'estop') {
      this.estop();
      return { ok: true };
    }
    if (checked.type === 'stop') {
      this.stopPerformance();
      return { ok: true };
    }
    if (checked.type === 'manual') {
      this.setManual(checked.enabled);
      return { ok: true };
    }
    if (this.manual && isPhysical(checked)) return { ok: false, reason: 'manual' };
    if (checked.type === 'expression') {
      this.expression = checked.expression;
      this.holdUntil = this.clock() + 1600;
      this.activity = 'reacting';
      this.publish();
      return { ok: true };
    }
    if (checked.type === 'look') {
      this.gaze = checked.gaze;
      this.publish();
      return { ok: true };
    }
    if (checked.type === 'remember') {
      this.deps.onRemember?.(checked.content);
      return { ok: true };
    }
    if (checked.type === 'dance') {
      const allowed = this.beginDance(checked.id, this.config.allowAutonomousDrive);
      return allowed ? { ok: true } : { ok: false, reason: 'dance_busy' };
    }
    if (checked.type === 'sound' || checked.type === 'music') {
      const priority = this.voice === 'off' ? PRIORITY.react : PRIORITY.conversation;
      const taken = this.deps.arbiter.acquire('audio', 'conversation', priority);
      if (!taken.ok) return { ok: false, reason: taken.reason };
      if (taken.displaced) this.deps.audio.stopOwner(taken.displaced);
      void this.playOwned(checked.id, 'conversation');
      return { ok: true };
    }
    if (checked.type === 'neck' || checked.type === 'move') {
      if (checked.type === 'move' && this.voice === 'off' && !this.config.allowAutonomousDrive) {
        return { ok: false, reason: 'drive_disabled' };
      }
      const owner = this.voice === 'off' ? 'behaviour' : 'conversation';
      const priority = owner === 'conversation' ? PRIORITY.conversation : PRIORITY.react;
      const taken = this.deps.arbiter.acquire('motion', owner, priority);
      if (!taken.ok) return { ok: false, reason: taken.reason };
      const command =
        checked.type === 'neck'
          ? {
              type: 'neck' as const,
              yaw: checked.yaw,
              pitch: checked.pitch,
              ms: checked.ms ?? 480,
            }
          : {
              type: 'drive' as const,
              linear: checked.linear,
              angular: checked.angular,
              ms: checked.ms ?? 350,
            };
      this.dispatchPhysical(command);
      this.scheduleMotionRelease(owner, command.ms);
      return { ok: true };
    }
    return { ok: false, reason: 'rejected' };
  }

  tick(now: number): void {
    if (this.estopped) {
      this.expression = 'sleepy';
      this.speaking = false;
      this.mode = 'character';
      this.activity = 'idle';
      this.publish();
      return;
    }

    if (this.dance && now - this.dance.started >= (getRoutine(this.dance.id)?.durationMs ?? 0)) {
      this.endDance();
    } else if (this.dance) {
      this.advanceDance(now);
    }

    if (this.voice !== 'off') {
      this.mode = this.dance ? 'performance' : 'conversation';
      this.activity = this.dance
        ? 'dancing'
        : this.voice === 'speaking'
          ? 'speaking'
          : this.voice === 'thinking'
            ? 'thinking'
            : 'listening';
      this.speaking = this.voice === 'speaking';
      if (now >= this.holdUntil && !this.dance) {
        this.expression = this.voice === 'thinking' ? 'curious' : this.voice === 'speaking' ? 'happy' : 'curious';
        if (this.voice === 'listening') this.gaze = { x: 0, y: -0.04 };
        if (this.voice === 'thinking') this.gaze = { x: 0.08, y: -0.32 };
      }
      this.publish();
      return;
    }

    if (this.dance) {
      this.mode = 'performance';
      this.activity = 'dancing';
      this.speaking = false;
      this.publish();
      return;
    }

    const date = new Date(now);
    if (this.isAsleep(now) && !this.manual) {
      this.mode = 'character';
      this.activity = 'sleeping';
      this.expression = 'sleepy';
      this.gaze = { x: 0, y: 0.42 };
      this.speaking = false;
      this.publish();
      return;
    }

    this.mode = 'character';
    this.speaking = false;
    if (now < this.holdUntil) {
      this.activity = 'reacting';
      this.publish();
      return;
    }

    this.activity = this.manual ? 'manual' : 'idle';
    this.expression = 'neutral';
    if (!this.manual) {
      this.runIdle(now);
      this.runSchedule(date);
    }
    this.publish();
  }

  private isAsleep(now: number): boolean {
    const date = new Date(now);
    return (
      inSleepWindow(date, this.config.sleepStart, this.config.sleepEnd) ||
      now - this.lastInteraction >= this.config.sleepAfterMs
    );
  }

  private runIdle(now: number): void {
    if (this.config.expressiveness <= 0) return;
    const tracking = now - this.lastPerceptionAtMs < 1500;
    if (now >= this.next.look && !tracking) {
      const choice = GAZES[Math.floor(this.random() * GAZES.length)] ?? { x: 0, y: 0 };
      this.gaze = choice;
      this.next.look = now + 4000 + this.random() * 5000;
      if (this.config.allowAutonomousNeck) {
        this.sendNeck(choice.x * 18, choice.y * -10);
      }
    }
    if (now >= this.next.expression) {
      this.expression = this.random() > 0.45 ? 'happy' : 'curious';
      this.holdUntil = now + 1500;
      this.next.expression = now + 16000 + this.random() * 18000;
    }
    if (this.config.idleSounds && now >= this.next.sound) {
      this.next.sound = now + 28000 + this.random() * 36000;
      const assetId =
        soundForEmotion(this.expression, this.random) ??
        pickRandom('cute', this.random, ['idle'])?.id;
      if (assetId) void this.playBehaviour(assetId, PRIORITY.idle);
    }
    if (!tracking && now - this.lastInteraction >= this.config.attentionAfterMs && now >= this.next.attention) {
      this.next.attention = now + this.config.attentionAfterMs;
      this.expression = 'curious';
      this.gaze = { x: 0, y: -0.08 };
      this.holdUntil = now + 2200;
      const asset = pickRandom('cute', this.random, ['attention']) ?? pickRandom('effect', this.random);
      if (asset) void this.playBehaviour(asset.id, PRIORITY.react);
    }
    if (this.config.autonomousDance && now >= this.next.dance) {
      this.next.dance = now + this.config.danceEveryMs;
      this.beginDance(this.random() > 0.5 ? 'soft-sway' : 'little-bounce', false);
    }
  }

  private runSchedule(date: Date): void {
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}-${date.getMinutes()}`;
    for (const entry of this.config.schedule) {
      if (!entry.days.includes(date.getDay())) continue;
      if (entry.hour !== date.getHours() || entry.minute !== date.getMinutes()) continue;
      const stamp = `${entry.id}:${key}`;
      if (this.firedSchedule.has(stamp)) continue;
      this.firedSchedule.add(stamp);
      this.runScheduled(entry);
    }
  }

  private runScheduled(entry: ScheduleEntry): void {
    if (entry.kind === 'dance') {
      this.beginDance(entry.assetId, false);
      return;
    }
    const id =
      entry.kind === 'greeting'
        ? 'greeting.hello'
        : entry.assetId;
    void this.playBehaviour(id, PRIORITY.scheduled);
  }

  private beginDance(id: string, allowDrive: boolean): boolean {
    if (this.estopped || this.manual || this.dance) return false;
    const routine = getRoutine(id);
    if (!routine) return false;
    const motion = this.deps.arbiter.acquire('motion', 'performance', PRIORITY.performance);
    if (!motion.ok) return false;
    const silent = this.voice !== 'off';
    if (!silent) {
      const audio = this.deps.arbiter.acquire('audio', 'performance', PRIORITY.performance);
      if (!audio.ok) {
        this.deps.arbiter.release('motion', 'performance');
        return false;
      }
      if (audio.displaced) this.deps.audio.stopOwner(audio.displaced);
      void this.playOwned(routine.musicId, 'performance', true);
    }
    this.dance = {
      id,
      started: this.clock(),
      step: -1,
      allowDrive: allowDrive && !silent,
      silent,
    };
    this.mode = 'performance';
    this.activity = 'dancing';
    this.publish();
    return true;
  }

  private advanceDance(now: number): void {
    if (!this.dance) return;
    const routine = getRoutine(this.dance.id);
    if (!routine) return;
    const elapsed = now - this.dance.started;
    let index = this.dance.step;
    for (let stepIndex = 0; stepIndex < routine.steps.length; stepIndex += 1) {
      const step = routine.steps[stepIndex];
      if (step && step.atMs <= elapsed) index = stepIndex;
    }
    if (index === this.dance.step) return;
    this.dance.step = index;
    const step = routine.steps[index];
    if (!step) return;
    this.expression = step.expression;
    this.gaze = step.gaze;
    this.holdUntil = now + 1200;
    if (step.neck && this.config.allowAutonomousNeck) {
      this.dispatchPhysical({
        type: 'neck',
        yaw: step.neck.yaw,
        pitch: step.neck.pitch,
        ms: 450,
      });
    }
    if (step.drive && this.dance.allowDrive && this.config.allowAutonomousDrive) {
      this.dispatchPhysical({
        type: 'drive',
        linear: step.drive.linear,
        angular: step.drive.angular,
        ms: 300,
      });
    }
  }

  private endDance(): void {
    this.dance = null;
    this.deps.audio.stopOwner('performance');
    this.deps.arbiter.release('audio', 'performance');
    this.deps.arbiter.release('motion', 'performance');
    this.dispatchPhysical({ type: 'neck', yaw: 0, pitch: 0, ms: 500 });
  }

  private stopPerformance(): void {
    if (this.dance) this.endDance();
    this.deps.audio.stopOwner('behaviour');
    this.deps.audio.stopOwner('conversation');
    this.deps.arbiter.release('audio', 'behaviour');
    this.deps.arbiter.release('audio', 'conversation');
    this.deps.arbiter.release('motion', 'behaviour');
    this.dispatchPhysical({ type: 'drive', linear: 0, angular: 0, ms: 200 });
    this.activity = this.manual ? 'manual' : 'idle';
    this.publish();
  }

  private maybeGreet(): void {
    if (this.greeted || this.voice !== 'off') return;
    this.greeted = true;
    void this.playBehaviour('greeting.hello', PRIORITY.react);
  }

  private sendNeck(yaw: number, pitch: number): void {
    const taken = this.deps.arbiter.acquire('motion', 'behaviour', PRIORITY.idle);
    if (!taken.ok) return;
    this.dispatchPhysical({
      type: 'neck',
      yaw: Math.max(-18, Math.min(18, yaw)),
      pitch: Math.max(-8, Math.min(8, pitch)),
      ms: 600,
    });
    this.scheduleMotionRelease('behaviour', 600);
  }

  private async playBehaviour(assetId: string, priority: number): Promise<void> {
    const taken = this.deps.arbiter.acquire('audio', 'behaviour', priority);
    if (!taken.ok) return;
    if (taken.displaced) this.deps.audio.stopOwner(taken.displaced);
    await this.playOwned(assetId, 'behaviour');
  }

  private async playOwned(assetId: string, owner: string, loop = false): Promise<void> {
    const result = await this.deps.audio.play({ assetId, owner, loop });
    if (!result.ok) {
      if (owner === 'behaviour') this.deps.arbiter.release('audio', owner);
      if (owner === 'performance') this.deps.arbiter.release('audio', owner);
    }
  }

  private dispatchPhysical(command: PhysicalCommand): void {
    if (this.estopped && command.type !== 'estop') return;
    const safe = validatePhysicalCommand(command);
    if (safe) this.deps.sendPhysical(safe);
  }

  private scheduleMotionRelease(owner: string, ms: number): void {
    const existing = this.motionReleases.get(owner);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      if (this.motionReleases.get(owner) === timer) this.motionReleases.delete(owner);
      this.deps.arbiter.release('motion', owner);
    }, ms);
    this.motionReleases.set(owner, timer);
  }

  private publish(): void {
    const next = this.face;
    const prev = this.lastPublished;
    if (
      prev &&
      prev.expression === next.expression &&
      prev.gaze.x === next.gaze.x &&
      prev.gaze.y === next.gaze.y &&
      prev.speaking === next.speaking &&
      prev.estop === next.estop &&
      prev.mode === next.mode &&
      prev.activity === next.activity
    ) {
      return;
    }
    this.lastPublished = next;
    this.deps.onFace(next);
  }
}
