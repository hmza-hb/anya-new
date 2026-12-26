import type { Gaze } from '../domain/types';
import { clamp } from '../lib/clamp';
import {
  closenessFromDistance,
  closenessFromPerson,
  gazeFromHand,
  gazeFromPerson,
  neckForGaze,
} from './geometry';
import type { AnticipationConfig, AnticipationOutput, AnticipationPhase, PerceptionObservation } from './types';

const DEFAULTS: AnticipationConfig = {
  headDelayMs: 320,
  headDurationMs: 680,
  lossHoldMs: 900,
  approachThreshold: 0.06,
};

type Resolved = {
  gaze: Gaze;
  closeness: number;
  approaching: boolean;
  source: 'hand' | 'person' | 'proximity';
};

/** Turns noisy hand/face/proximity observations into eyes-first, head-second motion. */
export class AnticipationController {
  private readonly config: AnticipationConfig;
  private phase: AnticipationPhase = 'idle';
  private gaze: Gaze = { x: 0, y: 0 };
  private targetNeck = { yaw: 0, pitch: 0 };
  private noticeAtMs = 0;
  private lastSeenAtMs = 0;
  private closeness = 0;
  private approaching = false;
  private lastCloseness = 0;
  private lastClosenessAtMs = 0;
  private lastEmittedNeck: { yaw: number; pitch: number } | null = null;

  constructor(config: Partial<AnticipationConfig> = {}) {
    this.config = { ...DEFAULTS, ...config };
  }

  get currentPhase(): AnticipationPhase {
    return this.phase;
  }

  reset(): void {
    this.phase = 'idle';
    this.gaze = { x: 0, y: 0 };
    this.targetNeck = { yaw: 0, pitch: 0 };
    this.noticeAtMs = 0;
    this.lastSeenAtMs = 0;
    this.closeness = 0;
    this.approaching = false;
    this.lastCloseness = 0;
    this.lastClosenessAtMs = 0;
    this.lastEmittedNeck = null;
  }

  update(observation: PerceptionObservation, nowMs = observation.atMs): AnticipationOutput {
    const resolved = this.resolve(observation, nowMs);

    if (!resolved) {
      if (this.phase === 'idle') return this.idleOutput();
      if (nowMs - this.lastSeenAtMs <= this.config.lossHoldMs) {
        this.phase = 'holding';
        return {
          phase: 'holding',
          gaze: { ...this.gaze },
          neck: null,
          approaching: false,
          closeness: this.closeness,
          notice: false,
        };
      }
      const neck =
        this.lastEmittedNeck &&
        (Math.abs(this.lastEmittedNeck.yaw) > 1.5 || Math.abs(this.lastEmittedNeck.pitch) > 1.5)
          ? { yaw: 0, pitch: 0, ms: 500 }
          : null;
      this.phase = 'idle';
      this.approaching = false;
      this.closeness = 0;
      this.lastEmittedNeck = neck ? { yaw: 0, pitch: 0 } : null;
      this.lastCloseness = 0;
      return { ...this.idleOutput(), neck };
    }

    // First acquisition (or re-acquisition after losing the person) starts with eyes only.
    const acquiring = this.phase === 'idle';
    if (acquiring) {
      this.gaze = { ...resolved.gaze };
      this.phase = 'notice';
      this.noticeAtMs = nowMs;
    } else {
      // Smooth tracking so landmark jitter never causes eye twitches.
      const alpha = resolved.approaching ? 0.55 : 0.38;
      this.gaze.x += (resolved.gaze.x - this.gaze.x) * alpha;
      this.gaze.y += (resolved.gaze.y - this.gaze.y) * alpha;
    }
    this.targetNeck = neckForGaze(this.gaze);
    this.lastSeenAtMs = nowMs;
    this.closeness = resolved.closeness;
    this.approaching = resolved.approaching;
    return this.emit(nowMs, acquiring);
  }

  private emit(nowMs: number, notice: boolean): AnticipationOutput {
    let neck: { yaw: number; pitch: number; ms: number } | null = null;
    const turnElapsed = nowMs - this.noticeAtMs - this.config.headDelayMs;
    if (turnElapsed >= 0) {
      this.phase = 'turn';
      const u = clamp(turnElapsed / this.config.headDurationMs, 0, 1);
      // Zero slope at both ends: smooth acceleration and deceleration.
      const eased = u * u * (3 - 2 * u);
      const yaw = this.targetNeck.yaw * eased;
      const pitch = this.targetNeck.pitch * eased;
      if (
        !this.lastEmittedNeck ||
        Math.abs(yaw - this.lastEmittedNeck.yaw) >= 0.8 ||
        Math.abs(pitch - this.lastEmittedNeck.pitch) >= 0.8
      ) {
        neck = { yaw: Math.round(yaw), pitch: Math.round(pitch), ms: 220 };
        this.lastEmittedNeck = { yaw, pitch };
      }
    }
    return {
      phase: this.phase,
      gaze: { ...this.gaze },
      neck,
      approaching: this.approaching,
      closeness: this.closeness,
      notice,
    };
  }

  private resolve(observation: PerceptionObservation, nowMs: number): Resolved | null {
    const person = observation.person;
    const hand = observation.hand;

    let closeness = 0;
    let gaze: Gaze | null = null;
    let source: Resolved['source'] = 'proximity';
    if (hand) {
      gaze = gazeFromHand(hand);
      closeness = person ? closenessFromPerson(person) : 0;
      source = 'hand';
    } else if (person) {
      gaze = gazeFromPerson(person);
      closeness = closenessFromPerson(person);
      source = 'person';
    } else if (observation.distanceCm !== null) {
      // A proximity sensor announces an approach without a bearing: Anya looks
      // attentively ahead and then lifts her head toward whoever is in front.
      gaze = { x: 0, y: -0.05 };
      closeness = closenessFromDistance(observation.distanceCm);
    }
    if (!gaze) return null;

    // Approach = getting closer quickly (growing face box or falling ToF distance).
    const dt = nowMs - this.lastClosenessAtMs;
    const rate = dt > 0 && dt < 700 ? (closeness - this.lastCloseness) / (dt / 1000) : 0;
    const delta = dt > 0 && dt < 700 ? closeness - this.lastCloseness : 0;
    const approaching = rate > 0.14 || delta > this.config.approachThreshold;
    this.lastCloseness = closeness;
    this.lastClosenessAtMs = nowMs;
    return { gaze, closeness, approaching, source };
  }

  private idleOutput(): AnticipationOutput {
    return {
      phase: 'idle',
      gaze: null,
      neck: null,
      approaching: false,
      closeness: 0,
      notice: false,
    };
  }
}
