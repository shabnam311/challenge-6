/**
 * In-memory TTL Cache with Least-Recently-Used (LRU) eviction.
 */
export class TTLLRUCache {
  /**
   * @param {Object} options
   * @param {number} [options.maxSize=500] - Maximum number of entries before LRU eviction
   * @param {number} [options.defaultTtlSeconds=60] - Default TTL in seconds
   */
  constructor({ maxSize = 500, defaultTtlSeconds = 60 } = {}) {
    this.maxSize = maxSize;
    this.defaultTtlMs = defaultTtlSeconds * 1000;
    this.map = new Map();
  }

  /**
   * Retrieve an item if not expired. Refreshes LRU order.
   *
   * @param {string} key
   * @returns {any|null}
   */
  get(key) {
    const entry = this.map.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return null;
    }

    // Refresh LRU order by deleting and re-inserting
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  /**
   * Store an item with an optional custom TTL in seconds.
   *
   * @param {string} key
   * @param {any} value
   * @param {number} [ttlSeconds]
   */
  set(key, value, ttlSeconds) {
    const ttlMs = ttlSeconds ? ttlSeconds * 1000 : this.defaultTtlMs;
    const expiresAt = Date.now() + ttlMs;

    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.maxSize) {
      // Evict least recently used (first key in iteration order)
      const oldestKey = this.map.keys().next().value;
      if (oldestKey !== undefined) {
        this.map.delete(oldestKey);
      }
    }

    this.map.set(key, { value, expiresAt });
  }

  /**
   * Check if a key exists and is unexpired without altering LRU order.
   *
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    const entry = this.map.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return false;
    }
    return true;
  }

  /**
   * Clear the entire cache.
   */
  clear() {
    this.map.clear();
  }

  /**
   * Current number of entries in the cache.
   * @returns {number}
   */
  get size() {
    return this.map.size;
  }
}

// Shared singleton cache instances
export const aqiCache = new TTLLRUCache({ maxSize: 500, defaultTtlSeconds: 60 });
export const geocodeCache = new TTLLRUCache({ maxSize: 500, defaultTtlSeconds: 3600 });
export const planCache = new TTLLRUCache({ maxSize: 500, defaultTtlSeconds: 600 });
