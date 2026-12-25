import type { SongDefinition, SongSummary } from '../types';
import { ANYA_WAKU } from './anyaWaku';
import { BUMBLEBEE } from './bumblebee';
import { TRY_EVERYTHING } from './tryEverything';

export const SONGS: readonly SongDefinition[] = [TRY_EVERYTHING, BUMBLEBEE, ANYA_WAKU];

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
