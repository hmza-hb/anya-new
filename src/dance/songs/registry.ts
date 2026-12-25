import type { Onset, SongDefinition, SongSummary } from '../types';
import { ANYA_WAKU_ONSETS } from './anyaWakuOnsets';
import { BUMBLEBEE_ONSETS } from './bumblebeeOnsets';
import { TRY_EVERYTHING } from './tryEverything';

function reactiveSong(
  id: string,
  title: string,
  src: string,
  durationMs: number,
  onsets: readonly Onset[],
): SongDefinition {
  return {
    id,
    title,
    subtitle: 'Beat reactive',
    src,
    durationMs,
    bpm: 115.65,
    choreographed: false,
    onsets,
    sections: [
      { startMs: 0, endMs: durationMs, mood: 'chorus', energy: 0.86, eyeMode: 'excited', headMix: 1 },
    ],
    cues: [],
  };
}

export const SONGS: readonly SongDefinition[] = [
  TRY_EVERYTHING,
  reactiveSong('bumblebee', 'Bumblebee', '/songs/bumblebee.mpeg', 51_043, BUMBLEBEE_ONSETS),
  reactiveSong('anya-waku', 'Anya Waku', '/songs/anya-waku.mpeg', 66_638, ANYA_WAKU_ONSETS),
];

export function getSong(id: string): SongDefinition | undefined {
  return SONGS.find((song) => song.id === id);
}

export function songSummaries(): readonly SongSummary[] {
  return SONGS.map(({ id, title, subtitle, durationMs, choreographed }) => ({
    id,
    title,
    subtitle,
    durationMs,
    choreographed,
  }));
}
