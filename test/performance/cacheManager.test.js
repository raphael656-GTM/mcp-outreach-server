/**
 * Unit tests for CacheManager
 */

import CacheManager from '../../src/performance/cacheManager.js';

describe('CacheManager', () => {
  let cache;

  beforeEach(() => {
    cache = new CacheManager({
      maxSize: 10,
      ttl: 1000,
      autoCleanup: false
    });
  });

  afterEach(() => {
    cache.stopCleanup();
  });

  describe('Basic Operations', () => {
    test('should store and retrieve values', async () => {
      const key = 'test-key';
      const value = { data: 'test' };
      
      cache.set(key, value);
      
      const retrieved = await cache.get(key, () => Promise.resolve({ data: 'new' }));
      expect(retrieved).toEqual(value);
    });

    test('should generate consistent cache keys', () => {
      const operation = 'search_prospects';
      const params1 = { name: 'John', company: 'Acme' };
      const params2 = { company: 'Acme', name: 'John' };
      
      const key1 = cache.generateKey(operation, params1);
      const key2 = cache.generateKey(operation, params2);
      
      expect(key1).toBe(key2);
    });

    test('should sort object keys recursively', () => {
      const obj = {
        z: 1,
        a: {
          y: 2,
          b: 3
        },
        m: [{ x: 4, c: 5 }]
      };
      
      const sorted = cache.sortObjectKeys(obj);
      
      expect(Object.keys(sorted)).toEqual(['a', 'm', 'z']);
      expect(Object.keys(sorted.a)).toEqual(['b', 'y']);
      expect(Object.keys(sorted.m[0])).toEqual(['c', 'x']);
    });
  });

  describe('TTL Management', () => {
    test('should respect TTL', async () => {
      const key = 'ttl-test';
      const value = { data: 'test' };
      
      cache.set(key, value, 100); // 100ms TTL
      
      // Should be cached
      const cached = await cache.get(key, () => Promise.resolve({ data: 'new' }));
      expect(cached).toEqual(value);
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Should fetch new value
      const newValue = await cache.get(key, () => Promise.resolve({ data: 'new' }));
      expect(newValue).toEqual({ data: 'new' });
    });

    test('should use custom TTL over default', () => {
      const key = 'custom-ttl';
      const value = { data: 'test' };
      
      cache.set(key, value, 5000);
      
      const entry = cache.cache.get(key);
      expect(entry.ttl).toBe(5000);
    });

    test('should identify expired entries', () => {
      const now = Date.now();
      
      const notExpired = { timestamp: now - 500, ttl: 1000 };
      const expired = { timestamp: now - 1500, ttl: 1000 };
      
      expect(cache.isExpired(notExpired, now)).toBe(false);
      expect(cache.isExpired(expired, now)).toBe(true);
    });
  });

  describe('LRU Eviction', () => {
    test('should evict least recently used item when full', () => {
      const cache = new CacheManager({ maxSize: 3, autoCleanup: false });
      
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      
      expect(cache.cache.size).toBe(3);
      
      // Add one more, should evict key1
      cache.set('key4', 'value4');
      
      expect(cache.cache.size).toBe(3);
      expect(cache.cache.has('key1')).toBe(false);
      expect(cache.cache.has('key4')).toBe(true);
    });

    test('should update LRU order on access', async () => {
      const cache = new CacheManager({ maxSize: 3, autoCleanup: false });
      
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      
      // Access key1, moving it to end
      await cache.get('key1', () => Promise.resolve('new'));
      
      // Add key4, should evict key2 (now oldest)
      cache.set('key4', 'value4');
      
      expect(cache.cache.has('key1')).toBe(true);
      expect(cache.cache.has('key2')).toBe(false);
      expect(cache.cache.has('key3')).toBe(true);
      expect(cache.cache.has('key4')).toBe(true);
    });
  });

  describe('Cache Statistics', () => {
    test('should track hits and misses', async () => {
      const fetchFn = jest.fn().mockResolvedValue({ data: 'test' });
      
      // First call - miss
      await cache.get('test-key', fetchFn);
      expect(cache.cacheStats.misses).toBe(1);
      expect(cache.cacheStats.hits).toBe(0);
      
      // Second call - hit
      await cache.get('test-key', fetchFn);
      expect(cache.cacheStats.misses).toBe(1);
      expect(cache.cacheStats.hits).toBe(1);
      
      expect(fetchFn).toHaveBeenCalledTimes(1);
    });

    test('should calculate hit rate correctly', async () => {
      const fetchFn = jest.fn().mockResolvedValue({ data: 'test' });
      
      await cache.get('key1', fetchFn); // miss
      await cache.get('key1', fetchFn); // hit
      await cache.get('key1', fetchFn); // hit
      await cache.get('key2', fetchFn); // miss
      
      const stats = cache.getStats();
      expect(stats.hitRate).toBe('50.00%');
      expect(stats.totalRequests).toBe(4);
    });

    test('should track access counts', async () => {
      const fetchFn = jest.fn().mockResolvedValue({ data: 'test' });
      
      await cache.get('key1', fetchFn);
      await cache.get('key1', fetchFn);
      await cache.get('key1', fetchFn);
      await cache.get('key2', fetchFn);
      
      const stats = cache.getStats();
      const topKeys = stats.topKeys;
      
      expect(topKeys[0].count).toBe(3);
      expect(topKeys[0].key).toContain('key1');
    });
  });

  describe('Cache Invalidation', () => {
    test('should invalidate by pattern', () => {
      cache.set('search:1', 'value1');
      cache.set('search:2', 'value2');
      cache.set('list:1', 'value3');
      cache.set('list:2', 'value4');
      
      const invalidated = cache.invalidate('search');
      
      expect(invalidated).toBe(2);
      expect(cache.cache.has('search:1')).toBe(false);
      expect(cache.cache.has('search:2')).toBe(false);
      expect(cache.cache.has('list:1')).toBe(true);
      expect(cache.cache.has('list:2')).toBe(true);
    });

    test('should invalidate by operation', () => {
      cache.set('search_prospects:params1', 'value1');
      cache.set('search_prospects:params2', 'value2');
      cache.set('list_prospects:params1', 'value3');
      
      const invalidated = cache.invalidateOperation('search_prospects');
      
      expect(invalidated).toBe(2);
      expect(cache.cache.size).toBe(1);
    });

    test('should clear all entries', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      
      const cleared = cache.clear();
      
      expect(cleared).toBe(3);
      expect(cache.cache.size).toBe(0);
      expect(cache.cacheStats.size).toBe(0);
    });
  });

  describe('Stale While Revalidate', () => {
    test('should return stale cache on error when configured', async () => {
      const key = 'stale-test';
      const value = { data: 'original' };
      
      cache.set(key, value, 100); // Short TTL
      
      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Fetch function that throws error
      const errorFn = jest.fn().mockRejectedValue(new Error('API Error'));
      
      // Should return stale value
      const result = await cache.get(key, errorFn, { useStaleOnError: true });
      
      expect(result).toEqual(value);
      expect(errorFn).toHaveBeenCalled();
    });

    test('should throw error when no stale cache available', async () => {
      const errorFn = jest.fn().mockRejectedValue(new Error('API Error'));
      
      await expect(
        cache.get('non-existent', errorFn, { useStaleOnError: true })
      ).rejects.toThrow('API Error');
    });
  });

  describe('Cache Import/Export', () => {
    test('should export cache entries', () => {
      cache.set('key1', { data: 'value1' });
      cache.set('key2', { data: 'value2' });
      
      const exported = cache.exportCache();
      
      expect(exported).toHaveLength(2);
      expect(exported[0].key).toBe('key1');
      expect(exported[0].data).toEqual({ data: 'value1' });
      expect(exported[0].remainingTTL).toBeGreaterThan(0);
    });

    test('should import cache entries', () => {
      const entries = [
        { key: 'imported1', data: { value: 1 }, remainingTTL: 5000, accessCount: 3 },
        { key: 'imported2', data: { value: 2 }, remainingTTL: 3000, accessCount: 1 }
      ];
      
      const imported = cache.importCache(entries);
      
      expect(imported).toBe(2);
      expect(cache.cache.has('imported1')).toBe(true);
      expect(cache.cache.has('imported2')).toBe(true);
      expect(cache.accessCount.get('imported1')).toBe(3);
    });

    test('should respect max size when importing', () => {
      const smallCache = new CacheManager({ maxSize: 2, autoCleanup: false });
      
      const entries = [
        { key: 'key1', data: 'value1', remainingTTL: 5000 },
        { key: 'key2', data: 'value2', remainingTTL: 5000 },
        { key: 'key3', data: 'value3', remainingTTL: 5000 }
      ];
      
      const imported = smallCache.importCache(entries);
      
      expect(imported).toBe(2);
      expect(smallCache.cache.size).toBe(2);
    });
  });

  describe('Memory Management', () => {
    test('should track memory usage', () => {
      cache.set('key1', { data: 'small' });
      cache.set('key2', { data: 'a'.repeat(1000) });
      
      cache.updateMemoryUsage();
      
      expect(cache.cacheStats.bytesUsed).toBeGreaterThan(0);
      expect(cache.cacheStats.bytesUsed).toBeGreaterThan(1000);
    });

    test('should include memory usage in stats', () => {
      cache.set('key1', { data: 'test'.repeat(1000) });
      
      const stats = cache.getStats();
      
      expect(parseFloat(stats.memoryUsageMB)).toBeGreaterThan(0);
    });
  });

  describe('Cache Warming', () => {
    test('should warm cache with preload data', () => {
      const preloadData = [
        { key: 'warm1', data: { value: 1 }, ttl: 5000 },
        { key: 'warm2', data: { value: 2 }, ttl: 3000 }
      ];
      
      const loaded = cache.warmUp(preloadData);
      
      expect(loaded).toBe(2);
      expect(cache.cache.has('warm1')).toBe(true);
      expect(cache.cache.has('warm2')).toBe(true);
    });
  });

  describe('Expiring Entries', () => {
    test('should identify entries about to expire', () => {
      cache.set('expire-soon', 'value1', 1000);
      cache.set('expire-later', 'value2', 10000);
      
      const expiring = cache.getExpiringEntries(2000);
      
      expect(expiring).toHaveLength(1);
      expect(expiring[0].key).toBe('expire-soon');
      expect(expiring[0].expiresIn).toBeLessThanOrEqual(1);
    });
  });
});