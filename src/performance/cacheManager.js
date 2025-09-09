/**
 * Cache Manager for Outreach API responses
 * Implements LRU cache with TTL support and performance metrics
 */

class CacheManager {
  constructor(config = {}) {
    this.maxSize = config.maxSize || 1000;
    this.ttl = config.ttl || 300000; // 5 minutes default
    this.cache = new Map();
    this.accessCount = new Map();
    this.cacheStats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      size: 0,
      bytesUsed: 0
    };
    
    // Start cleanup interval
    this.cleanupInterval = null;
    if (config.autoCleanup !== false) {
      this.startCleanup();
    }
  }

  generateKey(operation, params) {
    // Create consistent cache key from operation and parameters
    const sortedParams = this.sortObjectKeys(params);
    return `${operation}:${JSON.stringify(sortedParams)}`;
  }

  sortObjectKeys(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.sortObjectKeys(item));
    }
    
    return Object.keys(obj)
      .sort()
      .reduce((sorted, key) => {
        sorted[key] = this.sortObjectKeys(obj[key]);
        return sorted;
      }, {});
  }

  async get(key, fetchFunction, options = {}) {
    const now = Date.now();
    const cached = this.cache.get(key);

    if (cached && !this.isExpired(cached, now)) {
      this.cacheStats.hits++;
      this.accessCount.set(key, (this.accessCount.get(key) || 0) + 1);
      
      // Move to end (LRU)
      this.cache.delete(key);
      this.cache.set(key, cached);
      
      // Return cloned data to prevent mutations
      return JSON.parse(JSON.stringify(cached.data));
    }

    this.cacheStats.misses++;

    // Fetch fresh data
    try {
      const data = await fetchFunction();
      
      // Don't cache if specified
      if (!options.skipCache) {
        this.set(key, data, options.ttl);
      }
      
      return data;
    } catch (error) {
      // Return stale cache if available and configured
      if (cached && options.useStaleOnError) {
        console.warn('Using stale cache due to error:', error.message);
        return JSON.parse(JSON.stringify(cached.data));
      }
      throw error;
    }
  }

  set(key, data, customTtl) {
    // Check size limit
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    // Estimate memory usage (rough approximation)
    const dataSize = JSON.stringify(data).length;
    
    const entry = {
      data,
      timestamp: Date.now(),
      ttl: customTtl || this.ttl,
      size: dataSize
    };

    this.cache.set(key, entry);
    this.cacheStats.size = this.cache.size;
    this.updateMemoryUsage();
  }

  isExpired(entry, now) {
    return (now - entry.timestamp) > entry.ttl;
  }

  evictLRU() {
    // Evict least recently used item (first in Map)
    const firstKey = this.cache.keys().next().value;
    if (firstKey) {
      const entry = this.cache.get(firstKey);
      this.cache.delete(firstKey);
      this.accessCount.delete(firstKey);
      this.cacheStats.evictions++;
      this.updateMemoryUsage();
    }
  }

  invalidate(pattern) {
    let invalidated = 0;
    
    for (const key of this.cache.keys()) {
      if (!pattern || key.includes(pattern)) {
        this.cache.delete(key);
        this.accessCount.delete(key);
        invalidated++;
      }
    }
    
    this.cacheStats.size = this.cache.size;
    this.updateMemoryUsage();
    return invalidated;
  }

  invalidateOperation(operation) {
    return this.invalidate(`${operation}:`);
  }

  clear() {
    const size = this.cache.size;
    this.cache.clear();
    this.accessCount.clear();
    this.cacheStats.size = 0;
    this.cacheStats.bytesUsed = 0;
    return size;
  }

  startCleanup() {
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      let cleaned = 0;
      
      for (const [key, entry] of this.cache.entries()) {
        if (this.isExpired(entry, now)) {
          this.cache.delete(key);
          this.accessCount.delete(key);
          cleaned++;
        }
      }
      
      if (cleaned > 0) {
        this.cacheStats.size = this.cache.size;
        this.updateMemoryUsage();
      }
    }, 60000); // Clean every minute
  }

  stopCleanup() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  updateMemoryUsage() {
    let totalBytes = 0;
    for (const entry of this.cache.values()) {
      totalBytes += entry.size || 0;
    }
    this.cacheStats.bytesUsed = totalBytes;
  }

  getStats() {
    const totalRequests = this.cacheStats.hits + this.cacheStats.misses;
    const hitRate = totalRequests > 0 ? this.cacheStats.hits / totalRequests : 0;
    
    return {
      ...this.cacheStats,
      hitRate: (hitRate * 100).toFixed(2) + '%',
      totalRequests,
      memoryUsageMB: (this.cacheStats.bytesUsed / 1024 / 1024).toFixed(2),
      topKeys: this.getTopAccessedKeys(5),
      averageTTL: this.getAverageTTL()
    };
  }

  getTopAccessedKeys(limit = 5) {
    return Array.from(this.accessCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => {
        const [operation, params] = key.split(':', 2);
        return { 
          key, 
          operation,
          count,
          cached: this.cache.has(key)
        };
      });
  }

  getAverageTTL() {
    if (this.cache.size === 0) return 0;
    
    const now = Date.now();
    let totalRemaining = 0;
    let count = 0;
    
    for (const entry of this.cache.values()) {
      const remaining = Math.max(0, entry.ttl - (now - entry.timestamp));
      totalRemaining += remaining;
      count++;
    }
    
    return count > 0 ? Math.round(totalRemaining / count / 1000) : 0; // Return in seconds
  }

  warmUp(preloadData) {
    let loaded = 0;
    for (const { key, data, ttl } of preloadData) {
      if (this.cache.size < this.maxSize) {
        this.set(key, data, ttl);
        loaded++;
      }
    }
    return loaded;
  }

  // Get entries that are about to expire
  getExpiringEntries(withinMs = 60000) {
    const now = Date.now();
    const expiring = [];
    
    for (const [key, entry] of this.cache.entries()) {
      const remaining = entry.ttl - (now - entry.timestamp);
      if (remaining > 0 && remaining <= withinMs) {
        expiring.push({
          key,
          expiresIn: Math.round(remaining / 1000),
          accessCount: this.accessCount.get(key) || 0
        });
      }
    }
    
    return expiring.sort((a, b) => a.expiresIn - b.expiresIn);
  }

  // Export cache for persistence
  exportCache() {
    const entries = [];
    const now = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      if (!this.isExpired(entry, now)) {
        entries.push({
          key,
          data: entry.data,
          remainingTTL: entry.ttl - (now - entry.timestamp),
          accessCount: this.accessCount.get(key) || 0
        });
      }
    }
    
    return entries;
  }

  // Import cache from persistence
  importCache(entries) {
    let imported = 0;
    
    for (const entry of entries) {
      if (this.cache.size < this.maxSize && entry.remainingTTL > 0) {
        this.set(entry.key, entry.data, entry.remainingTTL);
        if (entry.accessCount) {
          this.accessCount.set(entry.key, entry.accessCount);
        }
        imported++;
      }
    }
    
    return imported;
  }
}

export default CacheManager;