import { isPermanentOpenAiKey, type AnyaEnv } from '../config/env';

export async function fetchEphemeralKey(env: Pick<AnyaEnv, 'openaiEphemeralKey' | 'openaiTokenUrl'>): Promise<string> {
  if (env.openaiEphemeralKey) {
    assertEphemeral(env.openaiEphemeralKey);
    return env.openaiEphemeralKey;
  }
  if (!env.openaiTokenUrl) {
    throw new Error('Voice is not configured.');
  }
  const response = await fetch(env.openaiTokenUrl, { method: 'GET', cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Token endpoint returned ${response.status}.`);
  }
  const payload = (await response.json()) as {
    value?: unknown;
    client_secret?: { value?: unknown };
  };
  const value =
    typeof payload.value === 'string'
      ? payload.value
      : typeof payload.client_secret?.value === 'string'
        ? payload.client_secret.value
        : '';
  assertEphemeral(value);
  return value.trim();
}

export function assertEphemeral(value: string): void {
  const key = value.trim();
  if (!key) throw new Error('Missing ephemeral client secret.');
  if (isPermanentOpenAiKey(key)) {
    throw new Error('Refusing a permanent OpenAI API key in the browser. Use an ephemeral client secret.');
  }
}
