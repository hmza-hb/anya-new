export type AnyaEnv = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseAnonymousSignIn: boolean;
  robotId?: string;
  esp32Url?: string;
  openaiEphemeralKey?: string;
  openaiTokenUrl?: string;
  openaiModel: string;
  voice: string;
};

function present(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function isPermanentOpenAiKey(value: string): boolean {
  return /^sk[-_]/i.test(value.trim());
}

export function supabaseKeyRole(key: string): string | undefined {
  const part = key.split('.')[1];
  if (!part) return undefined;
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(padded)) as { role?: unknown };
    return typeof json.role === 'string' ? json.role : undefined;
  } catch {
    return undefined;
  }
}

export function readEnv(source: ImportMetaEnv = import.meta.env): AnyaEnv {
  const supabaseAnonKey = present(source.VITE_SUPABASE_ANON_KEY);
  const safeSupabaseKey =
    supabaseAnonKey && supabaseKeyRole(supabaseAnonKey) === 'service_role'
      ? undefined
      : supabaseAnonKey;

  const openaiEphemeralKey = present(source.VITE_OPENAI_EPHEMERAL_KEY);
  const safeEphemeral =
    openaiEphemeralKey && isPermanentOpenAiKey(openaiEphemeralKey)
      ? undefined
      : openaiEphemeralKey;

  return {
    supabaseUrl: present(source.VITE_SUPABASE_URL),
    supabaseAnonKey: safeSupabaseKey,
    supabaseAnonymousSignIn: present(source.VITE_SUPABASE_ANON_SIGN_IN) === 'true',
    robotId: present(source.VITE_ROBOT_ID),
    esp32Url: present(source.VITE_ESP32_WS_URL),
    openaiEphemeralKey: safeEphemeral,
    openaiTokenUrl: present(source.VITE_OPENAI_EPHEMERAL_TOKEN_URL),
    openaiModel: present(source.VITE_OPENAI_REALTIME_MODEL) ?? 'gpt-realtime',
    voice: present(source.VITE_ANYA_VOICE) ?? 'marin',
  };
}

export const env = readEnv();
