import { describe, test, expect, beforeEach } from '@jest/globals';
import { TTLLRUCache } from '../../src/services/cache.js';

describe('Service: TTLLRUCache unit tests', () => {
  let cache;

  beforeEach(() => {
    cache = new TTLLRUCache({ maxSize: 3, defaultTtlSeconds: 1 });
  });

  test('sets and gets entries successfully', () => {
    cache.set('city:delhi', { aqi: 250 });
    expect(cache.get('city:delhi')).toEqual({ aqi: 250 });
    expect(cache.has('city:delhi')).toBe(true);
  });

  test('expires entries after TTL', async () => {
    cache.set('city:temp', { val: 1 }, 0.05); // 50ms TTL
    expect(cache.get('city:temp')).toEqual({ val: 1 });

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(cache.get('city:temp')).toBeNull();
    expect(cache.has('city:temp')).toBe(false);
  });

  test('evicts least recently used item when maxSize is exceeded', () => {
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);

    // Cache is full (size 3)
    expect(cache.size).toBe(3);

    // Access 'a' so 'b' becomes the oldest
    cache.get('a');

    // Add 'd' -> 'b' should be evicted
    cache.set('d', 4);

    expect(cache.get('b')).toBeNull();
    expect(cache.get('a')).toBe(1);
    expect(cache.get('c')).toBe(3);
    expect(cache.get('d')).toBe(4);
  });

  test('clears all items cleanly', () => {
    cache.set('k1', 10);
    cache.set('k2', 20);
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.get('k1')).toBeNull();
  });
});
