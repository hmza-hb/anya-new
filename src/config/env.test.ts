import { describe, expect, it } from 'vitest';
import { isPermanentOpenAiKey, readEnv, supabaseKeyRole } from './env';

function jwt(payload: Record<string, unknown>): string {
  return `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify(payload))}.sig`;
}

describe('environment safety', () => {
  it('rejects permanent OpenAI keys and service-role Supabase keys', () => {
    expect(isPermanentOpenAiKey('sk-proj-abc')).toBe(true);
    expect(isPermanentOpenAiKey('ek_abc123')).toBe(false);
    expect(supabaseKeyRole(jwt({ role: 'service_role' }))).toBe('service_role');
    const env = readEnv({
      VITE_SUPABASE_ANON_KEY: jwt({ role: 'service_role' }),
      VITE_OPENAI_EPHEMERAL_KEY: 'sk-proj-abcdef',
    } as ImportMetaEnv);
    expect(env.supabaseAnonKey).toBeUndefined();
    expect(env.openaiEphemeralKey).toBeUndefined();
    expect(env.openaiModel).toBe('gpt-realtime');
  });

  it('keeps anon keys and ephemeral secrets', () => {
    const anon = jwt({ role: 'anon' });
    const env = readEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: anon,
      VITE_OPENAI_EPHEMERAL_KEY: 'ek_shortlived',
    } as ImportMetaEnv);
    expect(env.supabaseAnonKey).toBe(anon);
    expect(env.openaiEphemeralKey).toBe('ek_shortlived');
    expect(env.supabaseUrl).toBe('https://example.supabase.co');
  });
});
