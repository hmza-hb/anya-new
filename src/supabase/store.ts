import type { AnyaEnv } from '../config/env';
import type { ScheduleEntry } from '../behaviour/config';
import type { RemoteMedia, MediaCategory } from '../media/types';
import { ensureSession, type AnyaSupabase } from './client';
import { createLocalCache, type LocalCache, type PersistedState, type QueueItem } from './cache';
import type { Json, MusicLibraryRecord, ScheduledActivity, SoundLibraryRecord } from './types';

export type { PersistedState } from './cache';

const MEDIA_BUCKET = 'anya-media';

export class AnyaStore {
  private readonly cache: LocalCache;
  private activeRobotId: string | undefined;
  private flushing = false;

  constructor(
    private readonly client: AnyaSupabase | null,
    private readonly env: AnyaEnv,
    cache?: LocalCache,
  ) {
    this.cache =
      cache ?? createLocalCache(typeof window === 'undefined' ? undefined : window.localStorage);
  }

  get connected(): boolean {
    return this.client !== null;
  }

  get robotId(): string | undefined {
    return this.activeRobotId ?? this.env.robotId;
  }

  readCache(): PersistedState {
    return this.cache.read(this.robotId);
  }

  async load(requestedRobotId = this.env.robotId): Promise<PersistedState> {
    const cached = this.cache.read(requestedRobotId);
    const client = this.client;
    if (!client) return cached;
    try {
      const userId = await ensureSession(client, this.env.supabaseAnonymousSignIn);
      if (!userId) return cached;
      const robotId = await this.resolveRobot(client, requestedRobotId, userId);
      if (!robotId) return cached;
      this.activeRobotId = robotId;
      const state = await this.fetchState(client, robotId);
      this.cache.write(robotId, state);
      await this.flush();
      return state;
    } catch {
      return cached;
    }
  }

  remember(content: string, robotId = this.robotId): void {
    const state = this.cache.read(robotId);
    this.cache.write(robotId, {
      ...state,
      memories: [content, ...state.memories.filter((item) => item !== content)].slice(0, 24),
    });
    if (robotId) this.cache.enqueue({ kind: 'memory', robotId, content });
    void this.flush();
  }

  appendConversation(
    sessionId: string,
    role: 'user' | 'assistant' | 'system',
    transcript: string,
    robotId = this.robotId,
  ): void {
    if (!robotId || !transcript.trim()) return;
    this.cache.enqueue({ kind: 'conversation', robotId, sessionId, role, transcript });
    void this.flush();
  }

  logActivity(activity: string, source: string, detail?: Json, robotId = this.robotId): void {
    if (!robotId) return;
    this.cache.enqueue({ kind: 'activity', robotId, activity, source, detail });
    void this.flush();
  }

  async flush(): Promise<void> {
    const client = this.client;
    if (!client || this.flushing) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this.flushing = true;
    try {
      for (;;) {
        const [head] = this.cache.drain();
        if (!head) break;
        const ok = await this.writeItem(client, head);
        if (!ok) {
          this.cache.fail();
          break;
        }
        this.cache.ack();
      }
    } finally {
      this.flushing = false;
    }
  }

  subscribe(robotId: string | undefined, onChange: (state: PersistedState) => void): () => void {
    const client = this.client;
    if (!client || !robotId) return () => undefined;
    const filter = `robot_id=eq.${robotId}`;
    const channel = client
      .channel(`anya-sync-${robotId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'behaviour_configs', filter }, () => {
        void this.load(robotId).then(onChange);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'personality_settings', filter }, () => {
        void this.load(robotId).then(onChange);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scheduled_activities', filter }, () => {
        void this.load(robotId).then(onChange);
      });
    void channel.subscribe();
    return () => {
      void this.client?.removeChannel(channel);
    };
  }

  mediaFetcher(): (path: string) => Promise<ArrayBuffer | null> {
    return async (path) => {
      const client = this.client;
      if (!client) return null;
      try {
        const { data, error } = await client.storage.from(MEDIA_BUCKET).download(path);
        if (error || !data) return null;
        return await data.arrayBuffer();
      } catch {
        return null;
      }
    };
  }

  private async resolveRobot(
    client: AnyaSupabase,
    requested: string | undefined,
    userId: string,
  ): Promise<string | null> {
    if (requested) {
      const { data } = await client
        .from('robots')
        .select('id')
        .eq('id', requested)
        .eq('owner_id', userId)
        .maybeSingle();
      return data?.id ?? null;
    }
    const { data: existing } = await client
      .from('robots')
      .select('id')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (existing) return existing.id;
    const { data: created, error } = await client
      .from('robots')
      .insert({ owner_id: userId, name: 'Anya' })
      .select('id')
      .single();
    return error ? null : (created?.id ?? null);
  }

  private async fetchState(client: AnyaSupabase, robotId: string): Promise<PersistedState> {
    const [personality, behaviour, memories, preferences, scheduled, music, sound] = await Promise.all([
      client.from('personality_settings').select('*').eq('robot_id', robotId).maybeSingle(),
      client
        .from('behaviour_configs')
        .select('config')
        .eq('robot_id', robotId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from('memory_records')
        .select('content')
        .eq('robot_id', robotId)
        .order('created_at', { ascending: false })
        .limit(24),
      client.from('user_preferences').select('*').eq('robot_id', robotId).maybeSingle(),
      client.from('scheduled_activities').select('*').eq('robot_id', robotId).eq('enabled', true),
      client.from('music_library').select('*').limit(100),
      client.from('sound_library').select('*').limit(100),
    ]);
    const config = behaviour.data?.config;
    const behaviourPatch =
      config && typeof config === 'object' && !Array.isArray(config)
        ? (config as Record<string, unknown>)
        : undefined;
    const schedule = (scheduled.data ?? [])
      .filter((entry) => entry.days.length > 0)
      .map((entry: ScheduledActivity): ScheduleEntry => ({
        id: entry.id,
        kind: entry.kind,
        assetId: entry.asset_id,
        hour: entry.hour,
        minute: entry.minute,
        days: entry.days,
      }));
    return {
      behaviour: behaviourPatch as PersistedState['behaviour'],
      personality: personality.data ?? null,
      memories: (memories.data ?? []).map((row) => row.content),
      preferences: preferences.data ?? null,
      schedule,
      remoteMedia: [
        ...(music.data ?? []).map((row) => libraryToRemote(row)),
        ...(sound.data ?? []).map((row) => libraryToRemote(row)),
      ],
    };
  }

  private async writeItem(client: AnyaSupabase, item: QueueItem): Promise<boolean> {
    try {
      if (item.kind === 'memory') {
        const { error } = await client
          .from('memory_records')
          .insert({ robot_id: item.robotId, content: item.content, source: 'ai' });
        return !error;
      }
      if (item.kind === 'conversation') {
        const { error } = await client.from('conversation_history').insert({
          robot_id: item.robotId,
          session_id: item.sessionId,
          role: item.role,
          transcript: item.transcript,
        });
        return !error;
      }
      const { error } = await client.from('robot_activity_logs').insert({
        robot_id: item.robotId,
        activity: item.activity,
        source: item.source,
        detail: item.detail ?? null,
      });
      return !error;
    } catch {
      return false;
    }
  }
}

function libraryToRemote(row: MusicLibraryRecord | SoundLibraryRecord): RemoteMedia {
  return {
    assetId: row.asset_id,
    category: row.category as MediaCategory,
    title: row.title,
    storagePath: row.storage_path,
  };
}
