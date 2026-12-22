import type { PersonalitySettings } from '../supabase/types';
import { instructionsWithMemories } from './prompt';

export function instructionsFor(
  personality: PersonalitySettings | null | undefined,
  memories: readonly string[],
): string {
  const base = instructionsWithMemories(memories);
  if (!personality) return base;
  const traits = [
    `warmth ${Math.round(personality.warmth * 100)}%`,
    `playfulness ${Math.round(personality.playfulness * 100)}%`,
    `curiosity ${Math.round(personality.curiosity * 100)}%`,
    `energy ${Math.round(personality.energy * 100)}%`,
    `${personality.verbosity} responses`,
  ];
  const extra = personality.system_prompt_extra?.trim();
  return `${base}\n\nPersonality: ${traits.join(', ')}.${extra ? `\n${extra}` : ''}`;
}
