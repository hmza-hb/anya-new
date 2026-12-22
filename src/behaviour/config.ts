export type ScheduleEntry = {
  id: string;
  kind: 'music' | 'dance' | 'sound' | 'greeting';
  assetId: string;
  hour: number;
  minute: number;
  days: number[];
};

export type BehaviourConfig = {
  idleSounds: boolean;
  autonomousDance: boolean;
  allowAutonomousDrive: boolean;
  allowAutonomousNeck: boolean;
  attentionAfterMs: number;
  sleepAfterMs: number;
  danceEveryMs: number;
  sleepStart: string | null;
  sleepEnd: string | null;
  expressiveness: number;
  schedule: ScheduleEntry[];
};

export const DEFAULT_BEHAVIOUR: BehaviourConfig = {
  idleSounds: true,
  autonomousDance: true,
  allowAutonomousDrive: false,
  allowAutonomousNeck: true,
  attentionAfterMs: 90_000,
  sleepAfterMs: 8 * 60_000,
  danceEveryMs: 180_000,
  sleepStart: null,
  sleepEnd: null,
  expressiveness: 0.7,
  schedule: [],
};

export function minutesOf(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function inSleepWindow(date: Date, start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  const startMin = minutesOf(start);
  const endMin = minutesOf(end);
  if (startMin === null || endMin === null) return false;
  const now = date.getHours() * 60 + date.getMinutes();
  if (startMin === endMin) return false;
  if (startMin < endMin) return now >= startMin && now < endMin;
  return now >= startMin || now < endMin;
}
