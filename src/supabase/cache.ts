import type { BehaviourConfig, ScheduleEntry } from '../behaviour/config';
import type { RemoteMedia } from '../media/types';
import type { Json, PersonalitySettings, UserPreferences } from './types';

export type PersistedState = {
  behaviour?: Partial<BehaviourConfig>;
  personality?: PersonalitySettings | null;
  memories: string[];
  preferences?: UserPreferences | null;
  schedule: ScheduleEntry[];
  remoteMedia: RemoteMedia[];
};

export type QueueItem =
  | { kind: 'memory'; robotId: string; content: string }
  | {
      kind: 'conversation';
      robotId: string;
      sessionId: string;
      role: 'user' | 'assistant' | 'system';
      transcript: string;
    }
  | {
      kind: 'activity';
      robotId: string;
      activity: string;
      source: string;
      detail?: Json;
    };

export type LocalCache = {
  read(robotId: string | undefined): PersistedState;
  write(robotId: string | undefined, state: PersistedState): void;
  enqueue(item: QueueItem): void;
  drain(): QueueItem[];
  ack(): void;
  fail(): void;
};

const EMPTY: PersistedState = {
  memories: [],
  schedule: [],
  remoteMedia: [],
};

function safeParse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function textArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

export function normalizePersisted(value: unknown): PersistedState {
  const data = record(value);
  if (!data) return { ...EMPTY };
  const remoteMedia: RemoteMedia[] = Array.isArray(data.remoteMedia)
    ? data.remoteMedia.flatMap((entry) => {
        const item = record(entry);
        if (!item) return [];
        if (typeof item.assetId !== 'string' || typeof item.storagePath !== 'string') return [];
        return [
          {
            assetId: item.assetId,
            category: typeof item.category === 'string' ? (item.category as RemoteMedia['category']) : 'effect',
            title: typeof item.title === 'string' ? item.title : item.assetId,
            storagePath: item.storagePath,
          },
        ];
      })
    : [];
  const schedule: ScheduleEntry[] = Array.isArray(data.schedule)
    ? data.schedule.flatMap((entry) => {
        const item = record(entry);
        if (!item) return [];
        if (
          typeof item.id !== 'string' ||
          typeof item.assetId !== 'string' ||
          typeof item.hour !== 'number' ||
          typeof item.minute !== 'number' ||
          !Array.isArray(item.days) ||
          (item.kind !== 'music' && item.kind !== 'dance' && item.kind !== 'sound' && item.kind !== 'greeting')
        ) {
          return [];
        }
        return [
          {
            id: item.id,
            kind: item.kind,
            assetId: item.assetId,
            hour: item.hour,
            minute: item.minute,
            days: item.days.filter((day): day is number => typeof day === 'number'),
          },
        ];
      })
    : [];
  return {
    behaviour: record(data.behaviour) as Partial<BehaviourConfig> | undefined,
    personality: record(data.personality) as unknown as PersonalitySettings | null | undefined,
    memories: textArray(data.memories),
    preferences: record(data.preferences) as unknown as UserPreferences | null | undefined,
    schedule,
    remoteMedia,
  };
}

export function createLocalCache(storage: Storage | undefined): LocalCache {
  const stateKey = (robotId: string | undefined) => `anya.state.${robotId ?? 'default'}`;
  const queueKey = 'anya.write-queue';
  const maxQueue = 100;

  const readQueue = (): QueueItem[] => {
    const parsed = safeParse(storage?.getItem(queueKey) ?? null);
    return Array.isArray(parsed) ? (parsed as QueueItem[]) : [];
  };

  return {
    read(robotId) {
      return normalizePersisted(safeParse(storage?.getItem(stateKey(robotId)) ?? null));
    },
    write(robotId, state) {
      try {
        storage?.setItem(stateKey(robotId), JSON.stringify(state));
      } catch {
        // storage full or unavailable
      }
    },
    enqueue(item) {
      try {
        const queue = readQueue();
        if (queue.length >= maxQueue) queue.shift();
        queue.push(item);
        storage?.setItem(queueKey, JSON.stringify(queue));
      } catch {
        // storage unavailable
      }
    },
    drain() {
      return readQueue();
    },
    ack() {
      try {
        storage?.setItem(queueKey, JSON.stringify(readQueue().slice(1)));
      } catch {
        // storage unavailable
      }
    },
    fail() {
      // keep queue intact for the next online attempt
    },
  };
}
