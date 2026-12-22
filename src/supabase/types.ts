export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Timestamps = {
  created_at: string;
  updated_at: string;
};

type RobotRow = {
  id: string;
  owner_id: string;
  name: string;
  model: string;
  firmware_version: string | null;
  esp32_device_id: string | null;
  timezone: string;
  is_active: boolean;
} & Timestamps;

type PersonalityRow = {
  id: string;
  robot_id: string;
  name: string;
  warmth: number;
  playfulness: number;
  curiosity: number;
  energy: number;
  verbosity: 'brief' | 'balanced' | 'talkative';
  voice: string;
  system_prompt_extra: string | null;
  updated_at: string;
};

type BehaviourConfigRow = {
  id: string;
  robot_id: string;
  config: Json;
  version: number;
  updated_at: string;
};

type MemoryRow = {
  id: string;
  robot_id: string;
  content: string;
  source: 'ai' | 'conversation' | 'manual';
  importance: number;
  created_at: string;
};

type ConversationRow = {
  id: string;
  robot_id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  transcript: string;
  audio_storage_path: string | null;
  created_at: string;
};

type ScheduledActivityRow = {
  id: string;
  robot_id: string;
  kind: 'music' | 'dance' | 'sound' | 'greeting';
  asset_id: string;
  hour: number;
  minute: number;
  days: number[];
  enabled: boolean;
  label: string | null;
} & Timestamps;

type LibraryBase = {
  id: string;
  robot_id: string | null;
  asset_id: string;
  title: string;
  storage_path: string;
  duration_ms: number | null;
  volume: number;
  loop: boolean;
  tags: string[];
  is_user_asset: boolean;
  created_at: string;
};

type MusicLibraryRow = LibraryBase & { category: 'music' | 'dance' };
type SoundLibraryRow = LibraryBase & { category: 'voice' | 'cute' | 'greeting' | 'laughter' | 'effect' };

type UserPreferencesRow = {
  robot_id: string;
  master_volume: number;
  music_volume: number;
  sfx_volume: number;
  reduced_motion: boolean;
  auto_sleep: boolean;
  language: string;
  theme: string;
  updated_at: string;
};

type ActivityLogRow = {
  id: number;
  robot_id: string;
  activity: string;
  source: string;
  detail: Json | null;
  created_at: string;
};

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      robots: Table<RobotRow, Partial<RobotRow> & { owner_id: string }, Partial<RobotRow>>;
      personality_settings: Table<
        PersonalityRow,
        Partial<PersonalityRow> & { robot_id: string },
        Partial<PersonalityRow>
      >;
      behaviour_configs: Table<
        BehaviourConfigRow,
        Partial<BehaviourConfigRow> & { robot_id: string; config: Json },
        Partial<BehaviourConfigRow>
      >;
      memory_records: Table<
        MemoryRow,
        Partial<MemoryRow> & { robot_id: string; content: string },
        Partial<MemoryRow>
      >;
      conversation_history: Table<
        ConversationRow,
        Partial<ConversationRow> & { robot_id: string; session_id: string; role: ConversationRow['role']; transcript: string },
        Partial<ConversationRow>
      >;
      scheduled_activities: Table<
        ScheduledActivityRow,
        Partial<ScheduledActivityRow> & {
          robot_id: string;
          kind: ScheduledActivityRow['kind'];
          asset_id: string;
          hour: number;
          minute: number;
          days: number[];
        },
        Partial<ScheduledActivityRow>
      >;
      music_library: Table<
        MusicLibraryRow,
        Partial<MusicLibraryRow> & { asset_id: string; title: string; storage_path: string },
        Partial<MusicLibraryRow>
      >;
      sound_library: Table<
        SoundLibraryRow,
        Partial<SoundLibraryRow> & { asset_id: string; title: string; storage_path: string },
        Partial<SoundLibraryRow>
      >;
      user_preferences: Table<
        UserPreferencesRow,
        Partial<UserPreferencesRow> & { robot_id: string },
        Partial<UserPreferencesRow>
      >;
      robot_activity_logs: Table<
        ActivityLogRow,
        Partial<ActivityLogRow> & { robot_id: string; activity: string; source: string },
        Partial<ActivityLogRow>
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type RobotConfig = Database['public']['Tables']['robots']['Row'];
export type PersonalitySettings = Database['public']['Tables']['personality_settings']['Row'];
export type BehaviourConfigRecord = Database['public']['Tables']['behaviour_configs']['Row'];
export type MemoryRecord = Database['public']['Tables']['memory_records']['Row'];
export type ConversationRecord = Database['public']['Tables']['conversation_history']['Row'];
export type ScheduledActivity = Database['public']['Tables']['scheduled_activities']['Row'];
export type MusicLibraryRecord = Database['public']['Tables']['music_library']['Row'];
export type SoundLibraryRecord = Database['public']['Tables']['sound_library']['Row'];
export type UserPreferences = Database['public']['Tables']['user_preferences']['Row'];
export type ActivityLog = Database['public']['Tables']['robot_activity_logs']['Row'];
