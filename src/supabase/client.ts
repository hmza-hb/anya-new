import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AnyaEnv } from '../config/env';
import type { Database } from './types';

export type AnyaSupabase = SupabaseClient<Database>;

export function createSupabase(env: AnyaEnv): AnyaSupabase | null {
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;
  return createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
}

export async function ensureSession(
  client: AnyaSupabase,
  anonymousSignIn: boolean,
): Promise<string | null> {
  const current = await client.auth.getSession();
  if (current.data.session) return current.data.session.user.id;
  if (!anonymousSignIn) return null;
  const result = await client.auth.signInAnonymously();
  return result.data.session?.user.id ?? null;
}
