# Story: Search Performance Optimization with Caching

## Story ID: STORY-CUSTOM-006
## Priority: LOW
## Estimated Hours: 6
## Category: Performance
## Workspace: workspace-search-performance

## User Story
As a power user performing many searches,
I want search results to be cached and operations to run in parallel,
So that repeated searches are instant and bulk operations complete faster.

## Background
Current implementation makes sequential API calls without caching. Users searching for the same prospects repeatedly experience unnecessary delays. Bulk operations could be 3-5x faster with parallel execution.

## Acceptance Criteria
- [ ] Implement in-memory cache for search results
- [ ] Add configurable TTL for cached entries
- [ ] Enable parallel execution for bulk searches
- [ ] Implement cache warming for common searches
- [ ] Add cache statistics and monitoring
- [ ] Provide cache invalidation mechanisms
- [ ] Ensure cache doesn't exceed memory limits
- [ ] Add performance benchmarks

## Technical Requirements
1. Create cache manager: `src/performance/cacheManager.js`
2. Implement parallel executor: `src/performance/parallelExecutor.js`
3. Add performance monitor: `src/performance/performanceMonitor.js`
4. Create cache strategies: `src/performance/cacheStrategies.js`
5. Configuration: `config/performanceOptimization.json`
6. No modifications to existing search logic

## Implementation Details
```javascript
// src/performance/cacheManager.js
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
      size: 0
    };
    
    // Start cleanup interval
    this.startCleanup();
  }

  generateKey(operation, params) {
    // Create consistent cache key from operation and parameters
    const sortedParams = this.sortObjectKeys(params);
    return `${operation}:${JSON.stringify(sortedParams)}`;
  }

  sortObjectKeys(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    
    return Object.keys(obj)
      .sort()
      .reduce((sorted, key) => {
        sorted[key] = obj[key];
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
      
      return cached.data;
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
        return cached.data;
      }
      throw error;
    }
  }

  set(key, data, customTtl) {
    // Check size limit
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    const entry = {
      data,
      timestamp: Date.now(),
      ttl: customTtl || this.ttl
    };

    this.cache.set(key, entry);
    this.cacheStats.size = this.cache.size;
  }

  isExpired(entry, now) {
    return (now - entry.timestamp) > entry.ttl;
  }

  evictLRU() {
    // Evict least recently used item
    const firstKey = this.cache.keys().next().value;
    if (firstKey) {
      this.cache.delete(firstKey);
      this.accessCount.delete(firstKey);
      this.cacheStats.evictions++;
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
    return invalidated;
  }

  startCleanup() {
    setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of this.cache.entries()) {
        if (this.isExpired(entry, now)) {
          this.cache.delete(key);
          this.accessCount.delete(key);
        }
      }
      this.cacheStats.size = this.cache.size;
    }, 60000); // Clean every minute
  }

  getStats() {
    const hitRate = this.cacheStats.hits / 
      (this.cacheStats.hits + this.cacheStats.misses) || 0;
    
    return {
      ...this.cacheStats,
      hitRate: (hitRate * 100).toFixed(2) + '%',
      topKeys: this.getTopAccessedKeys(5)
    };
  }

  getTopAccessedKeys(limit) {
    return Array.from(this.accessCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => ({ key, count }));
  }

  warmUp(preloadData) {
    for (const { key, data, ttl } of preloadData) {
      this.set(key, data, ttl);
    }
  }
}

// src/performance/parallelExecutor.js
class ParallelExecutor {
  constructor(config = {}) {
    this.maxConcurrent = config.maxConcurrent || 5;
    this.batchSize = config.batchSize || 10;
    this.timeout = config.timeout || 30000;
    this.retryLimit = config.retryLimit || 3;
  }

  async executeParallel(tasks, options = {}) {
    const results = [];
    const errors = [];
    const startTime = Date.now();
    
    // Create batches
    const batches = this.createBatches(tasks, options.batchSize || this.batchSize);
    
    // Process batches with concurrency limit
    for (const batch of batches) {
      const batchResults = await this.processBatch(
        batch,
        options.maxConcurrent || this.maxConcurrent
      );
      
      results.push(...batchResults.successful);
      errors.push(...batchResults.failed);
      
      // Check timeout
      if (Date.now() - startTime > this.timeout) {
        errors.push({
          error: 'Timeout exceeded',
          remainingTasks: tasks.length - results.length - errors.length
        });
        break;
      }
    }

    return {
      results,
      errors,
      duration: Date.now() - startTime,
      successRate: results.length / tasks.length
    };
  }

  async processBatch(batch, maxConcurrent) {
    const successful = [];
    const failed = [];
    
    // Use Promise.allSettled for better error handling
    const promises = batch.map(task => 
      this.executeWithRetry(task)
        .then(result => ({ status: 'success', result }))
        .catch(error => ({ status: 'error', error }))
    );

    const outcomes = await Promise.allSettled(promises);
    
    for (const outcome of outcomes) {
      if (outcome.status === 'fulfilled') {
        if (outcome.value.status === 'success') {
          successful.push(outcome.value.result);
        } else {
          failed.push(outcome.value.error);
        }
      } else {
        failed.push(outcome.reason);
      }
    }

    return { successful, failed };
  }

  async executeWithRetry(task, retries = 0) {
    try {
      return await task();
    } catch (error) {
      if (retries < this.retryLimit) {
        // Exponential backoff
        const delay = Math.pow(2, retries) * 100;
        await this.sleep(delay);
        return this.executeWithRetry(task, retries + 1);
      }
      throw error;
    }
  }

  createBatches(items, batchSize) {
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// src/performance/performanceMonitor.js
class PerformanceMonitor {
  constructor() {
    this.metrics = new Map();
    this.thresholds = {
      slow: 1000,
      verySlow: 5000
    };
  }

  startOperation(name) {
    const id = `${name}_${Date.now()}_${Math.random()}`;
    this.metrics.set(id, {
      name,
      startTime: Date.now(),
      endTime: null,
      duration: null,
      status: 'running'
    });
    return id;
  }

  endOperation(id, status = 'success') {
    const metric = this.metrics.get(id);
    if (!metric) return null;

    metric.endTime = Date.now();
    metric.duration = metric.endTime - metric.startTime;
    metric.status = status;

    // Categorize performance
    if (metric.duration > this.thresholds.verySlow) {
      metric.performance = 'very-slow';
    } else if (metric.duration > this.thresholds.slow) {
      metric.performance = 'slow';
    } else {
      metric.performance = 'fast';
    }

    return metric;
  }

  getAverageTime(operationName) {
    const operations = Array.from(this.metrics.values())
      .filter(m => m.name === operationName && m.duration);
    
    if (operations.length === 0) return 0;
    
    const total = operations.reduce((sum, op) => sum + op.duration, 0);
    return total / operations.length;
  }

  getPerformanceReport() {
    const report = {};
    const operations = Array.from(this.metrics.values());
    
    // Group by operation name
    const grouped = operations.reduce((acc, op) => {
      if (!acc[op.name]) {
        acc[op.name] = [];
      }
      acc[op.name].push(op);
      return acc;
    }, {});

    for (const [name, ops] of Object.entries(grouped)) {
      const completed = ops.filter(op => op.duration);
      const successful = completed.filter(op => op.status === 'success');
      
      report[name] = {
        totalCalls: ops.length,
        averageTime: this.getAverageTime(name),
        successRate: (successful.length / completed.length * 100).toFixed(2) + '%',
        performance: {
          fast: completed.filter(op => op.performance === 'fast').length,
          slow: completed.filter(op => op.performance === 'slow').length,
          verySlow: completed.filter(op => op.performance === 'very-slow').length
        }
      };
    }

    return report;
  }

  clearOldMetrics(olderThanMs = 3600000) {
    const cutoff = Date.now() - olderThanMs;
    
    for (const [id, metric] of this.metrics.entries()) {
      if (metric.startTime < cutoff) {
        this.metrics.delete(id);
      }
    }
  }
}

module.exports = { CacheManager, ParallelExecutor, PerformanceMonitor };
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/performance/cacheManager.js` - Caching logic
- `src/performance/parallelExecutor.js` - Parallel execution
- `src/performance/performanceMonitor.js` - Performance tracking
- `src/performance/cacheStrategies.js` - Cache strategies
- `src/performance/cacheWarmer.js` - Cache warming
- `config/performanceOptimization.json` - Configuration
- `test/performance/cacheManager.test.js` - Unit tests

### Modified Files:
- None - Performance layer wraps existing functionality

## Configuration
```json
// config/performanceOptimization.json
{
  "cache": {
    "enabled": true,
    "maxSize": 1000,
    "ttl": 300000,
    "useStaleOnError": true,
    "warmupOnStart": true
  },
  "parallel": {
    "enabled": true,
    "maxConcurrent": 5,
    "batchSize": 10,
    "timeout": 30000,
    "retryLimit": 3
  },
  "monitoring": {
    "enabled": true,
    "metricsRetention": 3600000,
    "slowThreshold": 1000,
    "verySlowThreshold": 5000
  }
}
```

## Testing Scenarios
```javascript
describe('CacheManager', () => {
  test('caches search results', async () => {
    const cache = new CacheManager();
    const fetchFn = jest.fn().mockResolvedValue({ data: 'test' });
    
    const result1 = await cache.get('test-key', fetchFn);
    const result2 = await cache.get('test-key', fetchFn);
    
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(result1).toEqual(result2);
  });

  test('respects TTL', async () => {
    const cache = new CacheManager({ ttl: 100 });
    const fetchFn = jest.fn().mockResolvedValue({ data: 'test' });
    
    await cache.get('test-key', fetchFn);
    await new Promise(resolve => setTimeout(resolve, 150));
    await cache.get('test-key', fetchFn);
    
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});

describe('ParallelExecutor', () => {
  test('executes tasks in parallel', async () => {
    const executor = new ParallelExecutor({ maxConcurrent: 3 });
    const tasks = Array(10).fill().map((_, i) => 
      () => Promise.resolve(i)
    );
    
    const result = await executor.executeParallel(tasks);
    
    expect(result.results).toHaveLength(10);
    expect(result.errors).toHaveLength(0);
  });
});
```

## Success Metrics
- 80% cache hit rate for repeated searches
- 3x improvement in bulk search performance
- Average search time under 100ms for cached results
- Memory usage stays under 100MB

## Rollback Plan
- Feature flags: `ENABLE_SEARCH_CACHE=false`, `ENABLE_PARALLEL_SEARCH=false`
- Cache can be disabled without affecting functionality
- Falls back to sequential execution if parallel fails