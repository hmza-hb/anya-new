import { describe, expect, it } from 'vitest';
import { createLocalCache, normalizePersisted } from './cache';

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, value),
  };
}

describe('local cache and offline queue', () => {
  it('saves and restores state for a robot', () => {
    const cache = createLocalCache(memoryStorage());
    cache.write('robot-1', { memories: ['she likes chimes'], schedule: [], remoteMedia: [] });
    expect(cache.read('robot-1').memories).toEqual(['she likes chimes']);
    expect(cache.read('robot-2').memories).toEqual([]);
  });

  it('preserves queue order through drain, ack, and failure', () => {
    const cache = createLocalCache(memoryStorage());
    cache.enqueue({ kind: 'memory', robotId: 'r', content: 'one' });
    cache.enqueue({ kind: 'memory', robotId: 'r', content: 'two' });
    expect(cache.drain().map((item) => (item.kind === 'memory' ? item.content : ''))).toEqual(['one', 'two']);
    cache.fail();
    expect(cache.drain()).toHaveLength(2);
    cache.ack();
    expect(cache.drain().map((item) => (item.kind === 'memory' ? item.content : ''))).toEqual(['two']);
  });

  it('ignores malformed cached payloads', () => {
    expect(normalizePersisted('not json')).toEqual({ memories: [], schedule: [], remoteMedia: [] });
    expect(normalizePersisted({ memories: ['ok', 42], schedule: [{ bad: true }] }).memories).toEqual(['ok']);
    expect(normalizePersisted({ memories: ['ok'], schedule: [{ bad: true }] }).schedule).toEqual([]);
  });
});
