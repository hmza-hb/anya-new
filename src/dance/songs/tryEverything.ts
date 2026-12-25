import type { SongDefinition } from '../types';
import { TRY_EVERYTHING_ONSETS } from './tryEverythingOnsets';

export const TRY_EVERYTHING: SongDefinition = {
  id: 'try-again',
  title: 'Try Everything',
  subtitle: 'Full choreography',
  src: '/songs/try-again.mpeg',
  durationMs: 97_927,
  bpm: 115.65,
  style: 'try-everything',
  choreographed: true,
  onsets: TRY_EVERYTHING_ONSETS,
  sections: [
    { startMs: 0, endMs: 2000, mood: 'intro', energy: 0.38, eyeMode: 'wide', headMix: 0.4 },
    { startMs: 2000, endMs: 4000, mood: 'intro', energy: 0.48, eyeMode: 'excited', headMix: 0.6 },
    { startMs: 4000, endMs: 7000, mood: 'intro', energy: 0.62, eyeMode: 'excited', headMix: 0.85 },
    { startMs: 7000, endMs: 15_000, mood: 'oh', energy: 0.8, eyeMode: 'excited', headMix: 1 },
    { startMs: 15_000, endMs: 32_000, mood: 'verse', energy: 0.64, eyeMode: 'happy', headMix: 0.85 },
    { startMs: 32_000, endMs: 50_000, mood: 'prechorus', energy: 0.88, eyeMode: 'excited', headMix: 1.1 },
    { startMs: 50_000, endMs: 82_000, mood: 'chorus', energy: 0.98, eyeMode: 'excited', headMix: 1.2 },
    { startMs: 82_000, endMs: 94_000, mood: 'break', energy: 0.92, eyeMode: 'excited', headMix: 1.15 },
    { startMs: 94_000, endMs: 97_927, mood: 'finale', energy: 1, eyeMode: 'wide', headMix: 1.25 },
  ],
  cues: [
    // Opening: eyes open from closed to very wide, pupils wander, happy smile
    { atMs: 0, durationMs: 1900, lyric: 'eyes open', eyeMode: 'closed', mouth: 0.15, energy: 0.3 },
    { atMs: 980, durationMs: 900, lyric: 'wake', eyeMode: 'wide', head: 'lift', gazeX: -0.18, gazeY: -0.12, mouth: 0.35 },
    { atMs: 2130, durationMs: 1700, lyric: 'intro', eyeMode: 'wide', gazeX: 0.25, gazeY: -0.08, mouth: 0.6 },
    { atMs: 3410, durationMs: 1200, lyric: 'intro build', eyeMode: 'excited', head: 'bop', gazeX: -0.2, gazeY: 0.04, mouth: 0.55 },
    // Five "Oh" vocal hits, anchored to detected onsets
    { atMs: 4740, durationMs: 620, lyric: 'Oh', eyeMode: 'excited', head: 'bop', mouth: 0.72 },
    { atMs: 5500, durationMs: 620, lyric: 'Oh', eyeMode: 'happy', head: 'bop', mouth: 0.5 },
    { atMs: 6290, durationMs: 620, lyric: 'Oh', eyeMode: 'squint', head: 'bop', mouth: 0.78 },
    { atMs: 7150, durationMs: 620, lyric: 'Oh', eyeMode: 'excited', head: 'bop', mouth: 0.6 },
    { atMs: 8020, durationMs: 900, lyric: 'Oh', eyeMode: 'wide', head: 'bop', mouth: 0.82 },
    { atMs: 8880, durationMs: 620, lyric: 'Oh', eyeMode: 'excited', head: 'bop', mouth: 0.7 },
    { atMs: 9680, durationMs: 620, lyric: 'Oh', eyeMode: 'closed', head: 'bop', mouth: 0.5 },
    { atMs: 10_450, durationMs: 620, lyric: 'Oh', eyeMode: 'excited', head: 'bop', mouth: 0.75 },
    { atMs: 11_270, durationMs: 620, lyric: 'Oh', eyeMode: 'squint', head: 'bop', mouth: 0.6 },
    { atMs: 12_390, durationMs: 620, lyric: 'Oh', eyeMode: 'wide', head: 'bop', mouth: 0.8 },
    { atMs: 13_040, durationMs: 620, lyric: 'Oh', eyeMode: 'excited', head: 'bop', mouth: 0.72 },
    { atMs: 13_820, durationMs: 620, lyric: 'Oh', eyeMode: 'closed', head: 'bop', mouth: 0.56 },
    { atMs: 14_580, durationMs: 620, lyric: 'Oh', eyeMode: 'squint', head: 'bop', mouth: 0.78 },
    { atMs: 15_050, durationMs: 740, lyric: 'Oh', eyeMode: 'wide', head: 'bop', mouth: 0.82 },

    // Verse 1: relaxed but groovy
    { atMs: 16_400, durationMs: 1900, lyric: 'I messed up tonight', eyeMode: 'closed', head: 'bop', mouth: 0.52 },
    { atMs: 18_530, durationMs: 900, lyric: 'I lost another fight', eyeMode: 'happy', head: 'tilt-left', mouth: 0.48 },
    { atMs: 19_570, durationMs: 1400, lyric: 'Lost to myself', eyeMode: 'closed', head: 'sway-right', mouth: 0.45 },
    { atMs: 21_130, durationMs: 1900, lyric: "But I'll just start again", eyeMode: 'wide', head: 'spring', mouth: 0.66 },
    { atMs: 22_410, durationMs: 2500, lyric: 'I keep falling down', eyeMode: 'closed', head: 'sway-left', mouth: 0.5 },
    { atMs: 25_280, durationMs: 1300, lyric: 'I keep on hitting the ground', eyeMode: 'squint', head: 'wiggle', mouth: 0.62 },
    { atMs: 26_830, durationMs: 1900, lyric: 'I always get up now', eyeMode: 'wide', head: 'lift', mouth: 0.7 },
    { atMs: 29_430, durationMs: 2100, lyric: "To see what's next", eyeMode: 'curious', head: 'tilt-right', gazeX: 0.55, gazeY: -0.12, mouth: 0.34 },

    // Pre-chorus: birds don't just fly, they fall down and get up
    { atMs: 35_170, durationMs: 1700, lyric: "Birds don't just fly", eyeMode: 'wide', head: 'spring', mouth: 0.86, energy: 0.92 },
    { atMs: 37_230, durationMs: 1400, lyric: 'They fall down', eyeMode: 'squint', head: 'dip', mouth: 0.55 },
    { atMs: 38_820, durationMs: 1600, lyric: 'And get up', eyeMode: 'wide', head: 'spring', mouth: 0.85 },
    { atMs: 42_930, durationMs: 2200, lyric: 'Nobody learns', eyeMode: 'excited', head: 'wiggle', mouth: 0.7 },
    { atMs: 45_560, durationMs: 3200, lyric: "Without gettin' it wrong", eyeMode: 'closed', head: 'bop', mouth: 0.92, energy: 1 },

    // Chorus: high energy, smooth acceleration/deceleration
    { atMs: 51_110, durationMs: 2300, lyric: "I won't give up", eyeMode: 'closed', head: 'bop', mouth: 0.8 },
    { atMs: 54_400, durationMs: 2100, lyric: "No, I won't give in", eyeMode: 'excited', head: 'tilt-left', mouth: 0.75 },
    { atMs: 56_310, durationMs: 1600, lyric: "'Til I reach the end", eyeMode: 'wide', head: 'spring', mouth: 0.82 },
    { atMs: 58_010, durationMs: 1900, lyric: "And then I'll start again", eyeMode: 'wide', head: 'lift', mouth: 0.88 },
    { atMs: 60_100, durationMs: 1000, lyric: "No I won't leave", eyeMode: 'excited', head: 'sway-right', mouth: 0.74 },
    { atMs: 61_110, durationMs: 1900, lyric: 'I wanna try everything', eyeMode: 'closed', head: 'bop', mouth: 0.85 },
    { atMs: 63_190, durationMs: 1000, lyric: 'I wanna try', eyeMode: 'wide', head: 'spring', mouth: 0.9 },
    { atMs: 64_230, durationMs: 1700, lyric: 'Even though I could fail', eyeMode: 'squint', head: 'wiggle', mouth: 0.78 },
    // Chorus repeat, slightly more energetic
    { atMs: 66_280, durationMs: 2300, lyric: "I won't give up", eyeMode: 'closed', head: 'bop', mouth: 0.88, energy: 1.05 },
    { atMs: 67_670, durationMs: 2100, lyric: "No, I won't give in", eyeMode: 'excited', head: 'tilt-right', mouth: 0.82 },
    { atMs: 69_780, durationMs: 1600, lyric: "'Til I reach the end", eyeMode: 'wide', head: 'spring', mouth: 0.9 },
    { atMs: 71_000, durationMs: 1900, lyric: "And then I'll start again", eyeMode: 'wide', head: 'lift', mouth: 0.92 },
    { atMs: 72_010, durationMs: 1200, lyric: "No I won't leave", eyeMode: 'excited', head: 'sway-left', mouth: 0.8 },
    { atMs: 73_370, durationMs: 1900, lyric: 'I wanna try everything', eyeMode: 'closed', head: 'bop', mouth: 0.95 },
    { atMs: 74_630, durationMs: 1200, lyric: 'I wanna try', eyeMode: 'wide', head: 'spring', mouth: 0.92 },
    { atMs: 76_140, durationMs: 1800, lyric: 'Even though I could fail', eyeMode: 'squint', head: 'wiggle', mouth: 0.85 },
    { atMs: 78_240, durationMs: 1600, lyric: 'try everything', eyeMode: 'excited', head: 'bop', mouth: 0.9 },
    { atMs: 79_830, durationMs: 1700, lyric: 'try everything', eyeMode: 'wide', head: 'tilt-left', mouth: 0.88 },

    // Break / signature "Oh" dance with variations, then finale
    { atMs: 82_900, durationMs: 2600, lyric: 'Oh oh oh oh oh', eyeMode: 'excited', head: 'bop', mouth: 0.8 },
    { atMs: 87_060, durationMs: 1800, lyric: 'Try everything', eyeMode: 'wide', head: 'spring', mouth: 0.92 },
    { atMs: 91_220, durationMs: 2600, lyric: 'Oh oh oh oh oh', eyeMode: 'closed', head: 'bop', mouth: 0.76 },
    { atMs: 93_180, durationMs: 1600, lyric: 'Try everything', eyeMode: 'excited', head: 'wiggle', mouth: 0.9 },
    { atMs: 95_390, durationMs: 1000, lyric: 'Oh', eyeMode: 'closed', head: 'bop', mouth: 0.72 },
    { atMs: 96_130, durationMs: 1100, lyric: 'wide smile', eyeMode: 'wide', head: 'bop', mouth: 0.98, gazeX: 0.3 },
    { atMs: 97_330, durationMs: 600, lyric: 'finish', eyeMode: 'wide', head: 'lift', mouth: 1, gazeX: 0, gazeY: -0.18, energy: 1.1 },
  ],
};
