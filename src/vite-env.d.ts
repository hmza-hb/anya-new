/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SUPABASE_ANON_SIGN_IN?: string;
  readonly VITE_ROBOT_ID?: string;
  readonly VITE_ESP32_WS_URL?: string;
  readonly VITE_OPENAI_EPHEMERAL_KEY?: string;
  readonly VITE_OPENAI_EPHEMERAL_TOKEN_URL?: string;
  readonly VITE_OPENAI_REALTIME_MODEL?: string;
  readonly VITE_ANYA_VOICE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
