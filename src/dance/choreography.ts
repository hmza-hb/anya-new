import { clamp } from '../lib/clamp';
import type {
  BeatAction,
  DanceFrame,
  EyeMode,
  HeadActionKind,
  SongDefinition,
  SongSection,
} from './types';

export function smoothstep(value: number): number {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

// Quick attack, smooth release; both ends have zero derivative so head motion
// accelerates and decelerates smoothly instead of snapping mechanically.
export function bounceCurve(progress: number): number {
  const u = clamp(progress, 0, 1);
  if (u < 0.34) return smoothstep(u / 0.34);
  return 1 - smoothstep((u - 0.34) / 0.66);
}

export function pulse(progress: number): number {
  const s = Math.sin(Math.PI * clamp(progress, 0, 1));
  return s * s;
}

function hash(index: number): number {
  const x = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function sectionAt(song: SongDefinition, timeMs: number): SongSection {
  for (const section of song.sections) {
    if (timeMs >= section.startMs && timeMs < section.endMs) return section;
  }
  return song.sections[song.sections.length - 1] ?? {
    startMs: 0,
    endMs: song.durationMs,
    mood: 'chorus',
    energy: 0.8,
    eyeMode: 'excited',
    headMix: 1,
  };
}

export function buildBeatActions(song: SongDefinition): readonly BeatAction[] {
  return song.onsets.map(([timeSec, strength], index) => {
    const atMs = timeSec * 1000;
    const section = sectionAt(song, atMs);
    const v = hash(index + song.id.length * 31);
    const amp = section.energy * (0.65 + 0.35 * clamp(strength / 1.4, 0.25, 1)) * (0.86 + 0.28 * v);
    let head: HeadActionKind = 'bop';
    let eyePulse: EyeMode | null = null;
    let mouthPulse = 0;

    if (song.style === 'bumblebee') {
      // Fast 154 BPM buzzing: hovering bops, quick wing wiggles and darting tilts.
      const beat = index % 4;
      if (section.mood === 'break' || section.mood === 'verse') {
        head = beat === 0 ? 'bop' : beat === 1 ? 'tilt-left' : beat === 2 ? 'bop' : 'tilt-right';
        eyePulse = beat === 3 && v > 0.45 ? 'curious' : beat === 1 && v > 0.6 ? 'squint' : null;
        mouthPulse = strength > 0.6 ? clamp(0.28 + strength * 0.25, 0.25, 0.6) : 0.12;
      } else {
        head =
          strength > 1.05 && beat === 0
            ? 'spring'
            : beat === 1
              ? 'tilt-left'
              : beat === 2
                ? v > 0.55
                  ? 'wiggle'
                  : 'bop'
                : beat === 3
                  ? 'tilt-right'
                  : 'bop';
        eyePulse = index % 7 === 0 ? 'closed' : index % 5 === 2 ? 'squint' : 'wide';
        mouthPulse = strength > 0.75 ? clamp(0.5 + strength * 0.32, 0.4, 0.95) : 0.2;
      }
    } else if (song.style === 'anya-waku') {
      // 120 BPM anime sparkle: smooth bounces, playful tilts, dreamy mids,
      // and an explosive final chorus.
      const beat = index % 4;
      if (section.mood === 'verse' || section.mood === 'break') {
        head = beat === 0 ? 'bop' : beat === 1 ? 'sway-left' : beat === 2 ? 'bop' : 'sway-right';
        eyePulse = index % 6 === 3 ? 'closed' : index % 5 === 1 ? 'curious' : 'happy';
        mouthPulse = strength > 0.7 ? clamp(0.25 + strength * 0.24, 0.2, 0.6) : 0.1;
      } else if (section.mood === 'chorus' || section.mood === 'finale') {
        head =
          beat === 0
            ? 'bop'
            : beat === 1
              ? v > 0.5
                ? 'tilt-left'
                : 'spring'
              : beat === 2
                ? strength > 1.1
                  ? 'spring'
                  : 'bop'
                : v > 0.45
                  ? 'wiggle'
                  : 'tilt-right';
        eyePulse = index % 6 === 0 ? 'closed' : index % 7 === 3 ? 'squint' : 'wide';
        mouthPulse = strength > 0.8 ? clamp(0.55 + strength * 0.25, 0.45, 0.95) : 0.25;
      } else {
        head = beat === 1 ? 'tilt-right' : beat === 3 ? 'tilt-left' : 'bop';
        eyePulse = index % 5 === 2 ? 'squint' : 'excited';
        mouthPulse = strength > 0.65 ? clamp(0.4 + strength * 0.25, 0.35, 0.85) : 0.18;
      }
    } else if (section.mood === 'intro') {
      head = index % 4 === 3 ? 'tilt-right' : 'bop';
      mouthPulse = strength > 0.7 ? 0.35 : 0;
    } else if (section.mood === 'oh' || section.mood === 'break' || section.mood === 'finale') {
      // Five-beat vocal phrase: fast up-down bops on every "Oh", with small
      // wiggles / alternating tilts between phrases so it never loops like a GIF.
      const beat = index % 5;
      if (section.mood === 'oh') {
        head = beat === 3 && v > 0.82 ? 'wiggle' : 'bop';
      } else {
        head =
          beat === 4
            ? v > 0.5
              ? 'tilt-left'
              : 'tilt-right'
            : beat === 2 && v > 0.7
              ? 'wiggle'
              : 'bop';
      }
      eyePulse = beat === 3 && v > 0.35 ? 'closed' : beat === 1 && v > 0.72 ? 'squint' : 'wide';
      mouthPulse = beat === 0 || beat === 2 || (beat === 4 && v > 0.45) ? clamp(0.55 + strength * 0.22, 0.4, 0.95) : 0.15;
    } else if (section.mood === 'verse') {
      head = index % 6 === 2 ? 'sway-left' : index % 6 === 5 ? 'sway-right' : 'bop';
      mouthPulse = strength > 0.35 ? clamp(0.18 + strength * 0.22, 0.15, 0.55) : 0;
    } else {
      // Pre-chorus and chorus: cockatiel-on-a-beat energy without mechanical snaps.
      const beat = index % 4;
      head =
        beat === 1
          ? 'tilt-left'
          : beat === 3
            ? 'tilt-right'
            : beat === 2 && strength > 0.9
              ? 'spring'
              : 'bop';
      eyePulse = index % 7 === 0 ? 'closed' : index % 9 === 4 ? 'squint' : 'excited';
      mouthPulse = strength > 0.5 ? clamp(0.45 + strength * 0.3, 0.35, 0.95) : 0.2;
    }

    return { atMs, strength, index, head, amplitude: amp, eyePulse, mouthPulse };
  });
}

export type EyeNumbers = {
  openness: number;
  closedArc: number;
  squint: number;
  smile: number;
  sparkle: number;
};

export function eyePoseForMode(mode: EyeMode): EyeNumbers {
  switch (mode) {
    case 'wide':
      return { openness: 1.08, closedArc: 0, squint: 0, smile: 0.45, sparkle: 1 };
    case 'excited':
      return { openness: 1, closedArc: 0, squint: 0, smile: 1, sparkle: 1 };
    case 'happy':
      return { openness: 0.92, closedArc: 0, squint: 0, smile: 1, sparkle: 0.85 };
    case 'closed':
      return { openness: 0.04, closedArc: 1, squint: 0, smile: 1, sparkle: 0.35 };
    case 'squint':
      return { openness: 0.48, closedArc: 0.3, squint: 0.7, smile: 1, sparkle: 0.72 };
    case 'curious':
      return { openness: 1, closedArc: 0, squint: 0, smile: 0.25, sparkle: 0.42 };
  }
}

function mixEyes(a: EyeNumbers, b: EyeNumbers, t: number): EyeNumbers {
  return {
    openness: a.openness + (b.openness - a.openness) * t,
    closedArc: a.closedArc + (b.closedArc - a.closedArc) * t,
    squint: a.squint + (b.squint - a.squint) * t,
    smile: a.smile + (b.smile - a.smile) * t,
    sparkle: a.sparkle + (b.sparkle - a.sparkle) * t,
  };
}

function applyCueHead(
  frame: DanceFrame,
  kind: HeadActionKind,
  arc: number,
  u: number,
  energy: number,
): void {
  switch (kind) {
    case 'bop':
      frame.head.translateY += 9 * arc * energy;
      frame.head.pitch -= 8 * arc * energy;
      break;
    case 'dip':
      frame.head.translateY += 14 * arc * energy;
      frame.head.pitch -= 13 * arc * energy;
      frame.head.scale -= 0.025 * arc;
      break;
    case 'spring':
    case 'lift':
      frame.head.translateY -= 14 * arc * energy;
      frame.head.pitch += 13 * arc * energy;
      frame.head.scale += 0.03 * arc;
      break;
    case 'tilt-left':
    case 'sway-left':
      frame.head.rotate -= 6.5 * arc * energy;
      frame.head.yaw -= 11 * arc * energy;
      frame.head.translateX -= 7 * arc * energy;
      break;
    case 'tilt-right':
    case 'sway-right':
      frame.head.rotate += 6.5 * arc * energy;
      frame.head.yaw += 11 * arc * energy;
      frame.head.translateX += 7 * arc * energy;
      break;
    case 'wiggle':
      frame.head.rotate += Math.sin(u * Math.PI * 5) * 6 * arc * energy;
      frame.head.yaw += Math.sin(u * Math.PI * 5) * 9 * arc * energy;
      break;
  }
}

function emptyFrame(song: SongDefinition, timeMs: number): DanceFrame {
  return {
    songId: song.id,
    title: song.title,
    timeMs,
    durationMs: song.durationMs,
    energy: 0,
    liveEnergy: 0,
    head: { translateX: 0, translateY: 0, rotate: 0, scale: 1, pitch: 0, yaw: 0 },
    eyes: { openness: 1, closedArc: 0, squint: 0, smile: 1, sparkle: 0.9, gazeX: 0, gazeY: 0 },
    mouth: { open: 0.25, smile: 1 },
    blush: 0.5,
    bopCount: 0,
  };
}

export function evaluateDance(
  song: SongDefinition,
  timeMs: number,
  liveEnergy = 0,
  actions: readonly BeatAction[] = buildBeatActions(song),
): DanceFrame {
  const t = clamp(timeMs, 0, song.durationMs);
  const frame = emptyFrame(song, t);
  const section = sectionAt(song, t);
  const beatSec = 60 / song.bpm;
  const live = clamp(liveEnergy, 0, 1);

  // Base groove keeps the face breathing even between vocal onsets.
  const groove = Math.sin((t / 1000) * (Math.PI * 2) / (beatSec * 2));
  frame.head.translateY += groove * 2.2 * section.energy * section.headMix;
  frame.head.rotate += Math.sin((t / 1000) * (Math.PI * 2) / (beatSec * 4)) * 1.5 * section.energy;
  frame.head.pitch += groove * 1.4 * section.energy;
  frame.head.yaw += Math.sin((t / 1000) * (Math.PI * 2) / (beatSec * 6)) * 2.4 * section.energy;

  let eyes = eyePoseForMode(section.eyeMode);
  let gazeX = 0;
  let gazeY = 0;
  let mouthOpen = 0.25;
  let energy = section.energy;

  // Lyric cues drive expression, gaze, mouth shape, and primary head gesture.
  // Fades are summed across active cues so overlapping lyrics never snap the face.
  let lastCue = 0;
  for (let i = 0; i < song.cues.length; i += 1) {
    if ((song.cues[i]?.atMs ?? Infinity) <= t) lastCue = i;
    else break;
  }
  const activeCues: number[] = [];
  for (let i = lastCue; i >= 0; i -= 1) {
    const entry = song.cues[i];
    if (!entry || entry.atMs + 4000 < t) break;
    activeCues.push(i);
  }
  activeCues.reverse();
  for (const index of activeCues) {
    const entry = song.cues[index];
    if (!entry) continue;
    const enter = smoothstep((t - entry.atMs) / 220);
    const leave = 1 - smoothstep((t - entry.atMs - entry.durationMs) / 420);
    const weight = enter * leave;
    if (weight > 0) {
      eyes = mixEyes(eyes, eyePoseForMode(entry.eyeMode ?? section.eyeMode), weight);
      if (entry.gazeX !== undefined) gazeX += entry.gazeX * weight;
      if (entry.gazeY !== undefined) gazeY += entry.gazeY * weight;
      if (entry.mouth !== undefined) mouthOpen = Math.max(mouthOpen, entry.mouth * weight);
      if (entry.energy !== undefined) {
        energy = Math.max(energy, section.energy + (entry.energy - section.energy) * weight);
      }
    }
    if (entry.head) {
      const u = (t - entry.atMs) / entry.durationMs;
      if (u >= 0 && u <= 1) {
        applyCueHead(frame, entry.head, pulse(u), u, entry.energy ?? energy);
      }
    }
  }

  let bopCount = 0;
  for (const action of actions) {
    if (action.atMs > t) break;
    if (action.head === 'bop' || action.head === 'dip' || action.head === 'spring' || action.head === 'lift') {
      bopCount += 1;
    }
  }

  // Every beat action is derived from an actual detected onset in the song.
  const beatMs = beatSec * 1000;
  for (const action of actions) {
    const elapsed = t - action.atMs;
    if (elapsed < -beatMs || elapsed > beatMs * 1.05) continue;
    if (elapsed < 0) continue;
    const amp = action.amplitude * section.headMix * (0.94 + live * 0.12);
    const dur = beatMs * (action.head === 'sway-left' || action.head === 'sway-right' ? 0.95 : 0.52);
    const u = elapsed / dur;
    if (u > 1) continue;
    const env = bounceCurve(u);

    switch (action.head) {
      case 'bop':
        frame.head.translateY += 11 * amp * env;
        frame.head.pitch -= 10 * amp * env;
        frame.head.scale -= 0.012 * amp * env;
        break;
      case 'dip':
        frame.head.translateY += 15 * amp * env;
        frame.head.pitch -= 13 * amp * env;
        break;
      case 'spring':
      case 'lift':
        frame.head.translateY -= 14 * amp * env;
        frame.head.pitch += 13 * amp * env;
        frame.head.scale += 0.02 * amp * env;
        break;
      case 'tilt-left':
      case 'sway-left':
        frame.head.rotate -= 5.4 * amp * env;
        frame.head.yaw -= 9 * amp * env;
        frame.head.translateX -= 6 * amp * env;
        break;
      case 'tilt-right':
      case 'sway-right':
        frame.head.rotate += 5.4 * amp * env;
        frame.head.yaw += 9 * amp * env;
        frame.head.translateX += 6 * amp * env;
        break;
      case 'wiggle':
        frame.head.rotate += Math.sin(u * Math.PI * 3) * 4.5 * amp * pulse(u);
        frame.head.yaw += Math.sin(u * Math.PI * 3) * 7 * amp * pulse(u);
        break;
    }

    if (action.eyePulse && env > 0.1) {
      const blend = smoothstep((env - 0.1) / 0.8) * 0.6;
      eyes = mixEyes(eyes, eyePoseForMode(action.eyePulse), blend);
    }
    if (action.mouthPulse > 0) {
      mouthOpen = Math.max(mouthOpen, action.mouthPulse * env);
    }
  }

  // Opening: eyes smoothly open from closed to very wide over the first two
  // seconds, ahead of the first vocal beat.
  if (song.choreographed && t < 2000) {
    const open = smoothstep((t - 80) / 1400);
    eyes = mixEyes(eyePoseForMode('closed'), eyePoseForMode('wide'), open);
  }

  // Finale: big upward lift and wide excited eyes to finish on the last note.
  const remaining = song.durationMs - t;
  if (song.choreographed && remaining < 1200) {
    const finish = smoothstep(1 - remaining / 1200);
    frame.head.translateY -= 16 * finish;
    frame.head.pitch += 15 * finish;
    frame.head.scale += 0.035 * finish;
    eyes = mixEyes(eyes, eyePoseForMode('wide'), finish);
    mouthOpen = Math.max(mouthOpen, 0.95 * finish);
    gazeX *= 1 - finish;
    gazeY = -0.18 * finish;
  }

  frame.energy = energy;
  frame.liveEnergy = live;
  frame.head.translateX = clamp(frame.head.translateX, -26, 26);
  frame.head.translateY = clamp(frame.head.translateY, -28, 28);
  frame.head.rotate = clamp(frame.head.rotate, -13, 13);
  frame.head.pitch = clamp(frame.head.pitch, -18, 20);
  frame.head.yaw = clamp(frame.head.yaw, -18, 18);
  frame.head.scale = clamp(frame.head.scale, 0.96, 1.05);
  frame.eyes = {
    openness: clamp(eyes.openness, 0.04, 1.12),
    closedArc: clamp(eyes.closedArc, 0, 1),
    squint: clamp(eyes.squint, 0, 1),
    smile: clamp(eyes.smile, 0, 1),
    sparkle: clamp(eyes.sparkle + live * 0.12, 0, 1),
    gazeX: clamp(gazeX, -0.7, 0.7),
    gazeY: clamp(gazeY, -0.45, 0.45),
  };
  frame.mouth = { open: clamp(mouthOpen + live * 0.05, 0.12, 1), smile: clamp(eyes.smile, 0.2, 1) };
  frame.blush = clamp(0.42 + energy * 0.22 + live * 0.08, 0.3, 0.85);
  frame.bopCount = bopCount;
  return frame;
}
