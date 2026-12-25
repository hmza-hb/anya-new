import type { Onset } from './songs/tryEverythingOnsets';

export type { Onset };

export type SongStyle = 'try-everything' | 'bumblebee' | 'anya-waku';

export type SongMood =
  | 'intro'
  | 'oh'
  | 'verse'
  | 'prechorus'
  | 'chorus'
  | 'break'
  | 'finale';

export type EyeMode = 'wide' | 'happy' | 'closed' | 'squint' | 'curious' | 'excited';

export type HeadActionKind =
  | 'bop'
  | 'dip'
  | 'spring'
  | 'tilt-left'
  | 'tilt-right'
  | 'sway-left'
  | 'sway-right'
  | 'wiggle'
  | 'lift';

export type SongSection = {
  startMs: number;
  endMs: number;
  mood: SongMood;
  energy: number;
  eyeMode: EyeMode;
  headMix: number;
};

export type LyricCue = {
  atMs: number;
  durationMs: number;
  lyric: string;
  eyeMode?: EyeMode;
  head?: HeadActionKind;
  mouth?: number;
  gazeX?: number;
  gazeY?: number;
  energy?: number;
};

export type SongDefinition = {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  durationMs: number;
  bpm: number;
  style: SongStyle;
  choreographed: boolean;
  onsets: readonly Onset[];
  sections: readonly SongSection[];
  cues: readonly LyricCue[];
};

export type SongSummary = {
  id: string;
  title: string;
  subtitle: string;
  durationMs: number;
  choreographed: boolean;
};

export type BeatAction = {
  atMs: number;
  strength: number;
  index: number;
  head: HeadActionKind;
  amplitude: number;
  eyePulse: EyeMode | null;
  mouthPulse: number;
};

export type DanceFrame = {
  songId: string;
  title: string;
  timeMs: number;
  durationMs: number;
  energy: number;
  liveEnergy: number;
  head: {
    translateX: number;
    translateY: number;
    rotate: number;
    scale: number;
    pitch: number;
    yaw: number;
  };
  eyes: {
    openness: number;
    closedArc: number;
    squint: number;
    smile: number;
    sparkle: number;
    gazeX: number;
    gazeY: number;
  };
  mouth: {
    open: number;
    smile: number;
  };
  blush: number;
  bopCount: number;
};
