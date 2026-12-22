create extension if not exists pgcrypto;

create or replace function public.anya_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.anya_owns_robot(target_robot_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.robots r
    where r.id = target_robot_id and r.owner_id = auth.uid()
  );
$$;

create table if not exists public.robots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Anya',
  model text not null default 'anya-companion',
  firmware_version text,
  esp32_device_id text,
  timezone text not null default 'UTC',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.personality_settings (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid not null unique references public.robots(id) on delete cascade,
  name text not null default 'Anya',
  warmth real not null default 0.8 check (warmth between 0 and 1),
  playfulness real not null default 0.7 check (playfulness between 0 and 1),
  curiosity real not null default 0.6 check (curiosity between 0 and 1),
  energy real not null default 0.5 check (energy between 0 and 1),
  verbosity text not null default 'brief' check (verbosity in ('brief', 'balanced', 'talkative')),
  voice text not null default 'marin',
  system_prompt_extra text,
  updated_at timestamptz not null default now()
);

create table if not exists public.behaviour_configs (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid not null references public.robots(id) on delete cascade,
  config jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.memory_records (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid not null references public.robots(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 280),
  source text not null default 'ai' check (source in ('ai', 'conversation', 'manual')),
  importance smallint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_history (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid not null references public.robots(id) on delete cascade,
  session_id uuid not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  transcript text not null,
  audio_storage_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.scheduled_activities (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid not null references public.robots(id) on delete cascade,
  kind text not null check (kind in ('music', 'dance', 'sound', 'greeting')),
  asset_id text not null,
  hour smallint not null check (hour between 0 and 23),
  minute smallint not null check (minute between 0 and 59),
  days smallint[] not null check (array_length(days, 1) between 1 and 7),
  enabled boolean not null default true,
  label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.music_library (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid references public.robots(id) on delete cascade,
  asset_id text not null,
  category text not null check (category in ('music', 'dance')),
  title text not null,
  storage_path text not null,
  duration_ms integer,
  volume real not null default 0.25 check (volume between 0 and 1),
  loop boolean not null default false,
  tags text[] not null default '{}',
  is_user_asset boolean not null default false,
  created_at timestamptz not null default now(),
  unique nulls not distinct (robot_id, asset_id)
);

create table if not exists public.sound_library (
  id uuid primary key default gen_random_uuid(),
  robot_id uuid references public.robots(id) on delete cascade,
  asset_id text not null,
  category text not null check (category in ('voice', 'cute', 'greeting', 'laughter', 'effect')),
  title text not null,
  storage_path text not null,
  duration_ms integer,
  volume real not null default 0.3 check (volume between 0 and 1),
  loop boolean not null default false,
  tags text[] not null default '{}',
  is_user_asset boolean not null default false,
  created_at timestamptz not null default now(),
  unique nulls not distinct (robot_id, asset_id)
);

create table if not exists public.user_preferences (
  robot_id uuid primary key references public.robots(id) on delete cascade,
  master_volume real not null default 1 check (master_volume between 0 and 1),
  music_volume real not null default 0.25 check (music_volume between 0 and 1),
  sfx_volume real not null default 0.35 check (sfx_volume between 0 and 1),
  reduced_motion boolean not null default false,
  auto_sleep boolean not null default true,
  language text not null default 'en',
  theme text not null default 'light',
  updated_at timestamptz not null default now()
);

create table if not exists public.robot_activity_logs (
  id bigint generated always as identity primary key,
  robot_id uuid not null references public.robots(id) on delete cascade,
  activity text not null,
  source text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index if not exists robots_owner_idx on public.robots (owner_id);
create index if not exists behaviour_configs_robot_updated_idx on public.behaviour_configs (robot_id, updated_at desc);
create index if not exists memory_records_robot_created_idx on public.memory_records (robot_id, created_at desc);
create index if not exists conversation_history_robot_session_created_idx on public.conversation_history (robot_id, session_id, created_at desc);
create index if not exists scheduled_activities_robot_enabled_idx on public.scheduled_activities (robot_id, enabled);
create index if not exists music_library_robot_idx on public.music_library (robot_id);
create index if not exists sound_library_robot_idx on public.sound_library (robot_id);
create index if not exists activity_logs_robot_created_idx on public.robot_activity_logs (robot_id, created_at desc);

drop trigger if exists robots_updated_at on public.robots;
create trigger robots_updated_at before update on public.robots
for each row execute function public.anya_set_updated_at();

drop trigger if exists personality_updated_at on public.personality_settings;
create trigger personality_updated_at before update on public.personality_settings
for each row execute function public.anya_set_updated_at();

drop trigger if exists behaviour_configs_updated_at on public.behaviour_configs;
create trigger behaviour_configs_updated_at before update on public.behaviour_configs
for each row execute function public.anya_set_updated_at();

drop trigger if exists scheduled_activities_updated_at on public.scheduled_activities;
create trigger scheduled_activities_updated_at before update on public.scheduled_activities
for each row execute function public.anya_set_updated_at();

drop trigger if exists user_preferences_updated_at on public.user_preferences;
create trigger user_preferences_updated_at before update on public.user_preferences
for each row execute function public.anya_set_updated_at();

alter table public.robots enable row level security;
alter table public.personality_settings enable row level security;
alter table public.behaviour_configs enable row level security;
alter table public.memory_records enable row level security;
alter table public.conversation_history enable row level security;
alter table public.scheduled_activities enable row level security;
alter table public.music_library enable row level security;
alter table public.sound_library enable row level security;
alter table public.user_preferences enable row level security;
alter table public.robot_activity_logs enable row level security;

create policy "robots owner select" on public.robots for select to authenticated
using (owner_id = auth.uid());
create policy "robots owner insert" on public.robots for insert to authenticated
with check (owner_id = auth.uid());
create policy "robots owner update" on public.robots for update to authenticated
using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "robots owner delete" on public.robots for delete to authenticated
using (owner_id = auth.uid());

create policy "personality owner all" on public.personality_settings for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "behaviour owner all" on public.behaviour_configs for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "memory owner all" on public.memory_records for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "conversation owner all" on public.conversation_history for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "schedule owner all" on public.scheduled_activities for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "preferences owner all" on public.user_preferences for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "activity logs owner all" on public.robot_activity_logs for all to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));

create policy "music library read" on public.music_library for select to authenticated
using (robot_id is null or public.anya_owns_robot(robot_id));
create policy "music library write" on public.music_library for insert to authenticated
with check (public.anya_owns_robot(robot_id));
create policy "music library update" on public.music_library for update to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "music library delete" on public.music_library for delete to authenticated
using (public.anya_owns_robot(robot_id));

create policy "sound library read" on public.sound_library for select to authenticated
using (robot_id is null or public.anya_owns_robot(robot_id));
create policy "sound library write" on public.sound_library for insert to authenticated
with check (public.anya_owns_robot(robot_id));
create policy "sound library update" on public.sound_library for update to authenticated
using (public.anya_owns_robot(robot_id)) with check (public.anya_owns_robot(robot_id));
create policy "sound library delete" on public.sound_library for delete to authenticated
using (public.anya_owns_robot(robot_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'anya-media',
  'anya-media',
  false,
  20971520,
  array['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/x-m4a']
)
on conflict (id) do nothing;

create policy "anya media owner select" on storage.objects for select to authenticated
using (bucket_id = 'anya-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "anya media owner insert" on storage.objects for insert to authenticated
with check (bucket_id = 'anya-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "anya media owner update" on storage.objects for update to authenticated
using (bucket_id = 'anya-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "anya media owner delete" on storage.objects for delete to authenticated
using (bucket_id = 'anya-media' and (storage.foldername(name))[1] = auth.uid()::text);
