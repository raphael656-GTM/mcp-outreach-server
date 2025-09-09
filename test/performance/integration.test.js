/**
 * Integration test for performance optimization modules
 */

import CacheManager from '../../src/performance/cacheManager.js';
import ParallelExecutor from '../../src/performance/parallelExecutor.js';
import PerformanceMonitor from '../../src/performance/performanceMonitor.js';
import CacheStrategies from '../../src/performance/cacheStrategies.js';

describe('Performance Optimization Integration', () => {
  let cache;
  let executor;
  let monitor;
  let strategies;

  beforeEach(() => {
    cache = new CacheManager({ maxSize: 100, ttl: 5000 });
    executor = new ParallelExecutor({ maxConcurrent: 5 });
    monitor = new PerformanceMonitor();
    strategies = new CacheStrategies();
  });

  afterEach(() => {
    cache.stopCleanup();
    monitor.stopMaintenance();
  });

  test('Cache and Performance Monitor integration', async () => {
    // Start monitoring
    const opId = monitor.startOperation('test_operation');
    
    // Simulate cached operation
    const result = await cache.get('test-key', async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
      return { data: 'test' };
    });
    
    // End monitoring
    monitor.endOperation(opId, 'success');
    
    // Check results
    expect(result).toEqual({ data: 'test' });
    
    const report = monitor.getPerformanceReport();
    expect(report.summary.totalOperations).toBe(1);
    expect(report.byOperation.test_operation).toBeDefined();
  });

  test('Parallel Executor with Performance Monitoring', async () => {
    const tasks = Array(10).fill().map((_, i) => async () => {
      const opId = monitor.startOperation('parallel_task');
      await new Promise(resolve => setTimeout(resolve, 10));
      monitor.endOperation(opId, 'success');
      return i;
    });
    
    const result = await executor.executeParallel(tasks);
    
    expect(result.results).toHaveLength(10);
    
    const report = monitor.getPerformanceReport();
    expect(report.summary.totalOperations).toBe(10);
    expect(report.byOperation.parallel_task.totalCalls).toBe(10);
  });

  test('Cache Strategies with Cache Manager', async () => {
    // Test operation caching based on strategies
    const operation = 'list_sequences';
    const args = { limit: 50 };
    
    // Check if should cache
    expect(strategies.shouldCache(operation)).toBe(true);
    
    // Generate cache key
    const cacheKey = strategies.generateCacheKey(operation, args);
    expect(cacheKey).toContain('list_sequences');
    
    // Get TTL from strategy
    const ttl = strategies.getTTL(operation);
    expect(ttl).toBe(600000); // 10 minutes for list_sequences
    
    // Cache with strategy TTL
    cache.set(cacheKey, { data: 'sequences' }, ttl);
    
    // Verify cached
    const cached = await cache.get(cacheKey, () => Promise.resolve({ data: 'new' }));
    expect(cached).toEqual({ data: 'sequences' });
  });

  test('Complete workflow simulation', async () => {
    // Simulate bulk search with caching and monitoring
    const searchTasks = Array(20).fill().map((_, i) => async () => {
      const searchKey = `search_${i}`;
      const opId = monitor.startOperation('search_prospect');
      
      try {
        // Try cache first
        const result = await cache.get(searchKey, async () => {
          // Simulate API call
          await new Promise(resolve => setTimeout(resolve, 20));
          return { id: i, name: `Prospect ${i}` };
        });
        
        monitor.endOperation(opId, 'success');
        return result;
      } catch (error) {
        monitor.endOperation(opId, 'error');
        throw error;
      }
    });
    
    // Execute in parallel
    const execOpId = monitor.startOperation('bulk_search');
    const result = await executor.executeParallel(searchTasks, {
      maxConcurrent: 5,
      batchSize: 5
    });
    monitor.endOperation(execOpId, 'success');
    
    // Verify results
    expect(result.results).toHaveLength(20);
    expect(result.successRate).toBe(1);
    
    // Check cache stats
    const cacheStats = cache.getStats();
    expect(cacheStats.size).toBe(20);
    
    // Check performance report
    const report = monitor.getPerformanceReport();
    expect(report.byOperation.search_prospect.totalCalls).toBe(20);
    expect(report.byOperation.bulk_search.totalCalls).toBe(1);
    
    // Run again - should hit cache
    const secondRun = await executor.executeParallel(searchTasks, {
      maxConcurrent: 5
    });
    
    const updatedStats = cache.getStats();
    expect(updatedStats.hits).toBe(20);
    expect(updatedStats.hitRate).not.toBe('0.00%');
  });

  test('Cache invalidation with strategies', () => {
    // Set up some cached data
    cache.set('search_prospects:params1', 'data1');
    cache.set('search_prospects:params2', 'data2');
    cache.set('list_sequences:params1', 'data3');
    
    // Invalidate based on operation
    const invalidated = cache.invalidateOperation('search_prospects');
    expect(invalidated).toBe(2);
    expect(cache.cache.size).toBe(1);
    
    // Check what should be invalidated when prospect is updated
    const toInvalidate = strategies.getOperationsToInvalidate('prospect_update');
    expect(toInvalidate).toContain('search_prospects');
    expect(toInvalidate).toContain('list_prospects');
  });

  test('Performance metrics aggregation', async () => {
    // Run multiple operations
    for (let i = 0; i < 5; i++) {
      const opId = monitor.startOperation('fast_op');
      await new Promise(resolve => setTimeout(resolve, 10));
      monitor.endOperation(opId, 'success');
    }
    
    for (let i = 0; i < 3; i++) {
      const opId = monitor.startOperation('slow_op');
      await new Promise(resolve => setTimeout(resolve, 150));
      monitor.endOperation(opId, 'success');
    }
    
    const report = monitor.getPerformanceReport();
    
    // Check aggregated metrics
    expect(report.summary.totalOperations).toBe(8);
    expect(report.byOperation.fast_op.totalCalls).toBe(5);
    expect(report.byOperation.slow_op.totalCalls).toBe(3);
    
    // Fast operations should have lower average time
    expect(report.byOperation.fast_op.averageTime).toBeLessThan(
      report.byOperation.slow_op.averageTime
    );
  });
});