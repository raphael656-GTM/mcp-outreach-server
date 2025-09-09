/**
 * Unit tests for ParallelExecutor
 */

import ParallelExecutor from '../../src/performance/parallelExecutor.js';

describe('ParallelExecutor', () => {
  let executor;

  beforeEach(() => {
    executor = new ParallelExecutor({
      maxConcurrent: 3,
      batchSize: 5,
      timeout: 1000,
      retryLimit: 2
    });
  });

  describe('Basic Parallel Execution', () => {
    test('should execute tasks in parallel', async () => {
      const tasks = Array(10).fill().map((_, i) => 
        () => Promise.resolve(i)
      );
      
      const result = await executor.executeParallel(tasks);
      
      expect(result.results).toHaveLength(10);
      expect(result.errors).toHaveLength(0);
      expect(result.results).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    });

    test('should respect max concurrent limit', async () => {
      let concurrent = 0;
      let maxConcurrent = 0;
      
      const tasks = Array(10).fill().map(() => async () => {
        concurrent++;
        maxConcurrent = Math.max(maxConcurrent, concurrent);
        await new Promise(resolve => setTimeout(resolve, 50));
        concurrent--;
        return 'done';
      });
      
      await executor.executeParallel(tasks, { maxConcurrent: 3 });
      
      expect(maxConcurrent).toBeLessThanOrEqual(3);
    });

    test('should handle mixed success and failure', async () => {
      const tasks = [
        () => Promise.resolve('success1'),
        () => Promise.reject(new Error('error1')),
        () => Promise.resolve('success2'),
        () => Promise.reject(new Error('error2'))
      ];
      
      const result = await executor.executeParallel(tasks);
      
      expect(result.results).toHaveLength(2);
      expect(result.errors).toHaveLength(2);
      expect(result.results).toEqual(['success1', 'success2']);
      expect(result.errors[0].message).toBe('error1');
    });
  });

  describe('Batch Processing', () => {
    test('should process tasks in batches', async () => {
      const tasks = Array(15).fill().map((_, i) => () => Promise.resolve(i));
      
      const result = await executor.executeParallel(tasks, { batchSize: 5 });
      
      expect(result.results).toHaveLength(15);
      expect(result.metrics.totalTasks).toBe(15);
    });

    test('should create correct number of batches', () => {
      const items = Array(17).fill().map((_, i) => i);
      const batches = executor.createBatches(items, 5);
      
      expect(batches).toHaveLength(4);
      expect(batches[0]).toHaveLength(5);
      expect(batches[1]).toHaveLength(5);
      expect(batches[2]).toHaveLength(5);
      expect(batches[3]).toHaveLength(2);
    });
  });

  describe('Retry Logic', () => {
    test('should retry failed tasks', async () => {
      let attempts = 0;
      const task = jest.fn(() => {
        attempts++;
        if (attempts < 3) {
          return Promise.reject(new Error('ECONNRESET'));
        }
        return Promise.resolve('success');
      });
      
      const result = await executor.executeWithRetry(task, 5000);
      
      expect(result).toBe('success');
      expect(task).toHaveBeenCalledTimes(3);
      expect(executor.metrics.totalRetries).toBe(2);
    });

    test('should respect retry limit', async () => {
      const task = jest.fn(() => Promise.reject(new Error('ECONNRESET')));
      
      await expect(
        executor.executeWithRetry(task, 5000)
      ).rejects.toThrow('ECONNRESET');
      
      expect(task).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });

    test('should identify retryable errors', () => {
      const retryableError1 = new Error('Connection reset');
      retryableError1.code = 'ECONNRESET';
      
      const retryableError2 = { response: { status: 429 } };
      const retryableError3 = { response: { status: 503 } };
      
      const nonRetryableError1 = new Error('Bad request');
      const nonRetryableError2 = { response: { status: 400 } };
      
      expect(executor.shouldRetry(retryableError1)).toBe(true);
      expect(executor.shouldRetry(retryableError2)).toBe(true);
      expect(executor.shouldRetry(retryableError3)).toBe(true);
      expect(executor.shouldRetry(nonRetryableError1)).toBe(false);
      expect(executor.shouldRetry(nonRetryableError2)).toBe(false);
    });

    test('should use exponential backoff', () => {
      const delay0 = executor.calculateRetryDelay(0);
      const delay1 = executor.calculateRetryDelay(1);
      const delay2 = executor.calculateRetryDelay(2);
      
      expect(delay1).toBeGreaterThan(delay0);
      expect(delay2).toBeGreaterThan(delay1);
      expect(delay2).toBeLessThanOrEqual(10000); // Max cap
    });
  });

  describe('Timeout Handling', () => {
    test('should timeout long-running tasks', async () => {
      const task = () => new Promise(resolve => 
        setTimeout(() => resolve('done'), 2000)
      );
      
      await expect(
        executor.executeWithRetry(task, 500)
      ).rejects.toThrow('Task timeout');
    });

    test('should respect overall timeout', async () => {
      const tasks = Array(20).fill().map(() => 
        () => new Promise(resolve => setTimeout(() => resolve('done'), 100))
      );
      
      const result = await executor.executeParallel(tasks, { 
        timeout: 500,
        maxConcurrent: 1 
      });
      
      expect(result.results.length).toBeLessThan(20);
      expect(result.errors.some(e => e.message.includes('timeout'))).toBe(true);
    });
  });

  describe('Adaptive Concurrency', () => {
    test('should adjust concurrency based on task count', () => {
      expect(executor.getOptimalConcurrency(5, 20)).toBe(3);
      expect(executor.getOptimalConcurrency(30, 20)).toBe(5);
      expect(executor.getOptimalConcurrency(75, 20)).toBe(10);
      expect(executor.getOptimalConcurrency(200, 20)).toBe(15);
      expect(executor.getOptimalConcurrency(1000, 20)).toBe(20);
    });

    test('should use adaptive concurrency when enabled', async () => {
      const executor = new ParallelExecutor({ 
        adaptiveConcurrency: true,
        maxConcurrent: 20 
      });
      
      const smallTasks = Array(5).fill().map(() => () => Promise.resolve('done'));
      const result = await executor.executeParallel(smallTasks);
      
      expect(result.metrics.concurrencyUsed).toBe(3);
    });
  });

  describe('Progress Callback', () => {
    test('should call progress callback', async () => {
      const progressCallback = jest.fn();
      const tasks = Array(10).fill().map(() => () => Promise.resolve('done'));
      
      await executor.executeParallel(tasks, {
        batchSize: 3,
        progressCallback
      });
      
      expect(progressCallback).toHaveBeenCalled();
      const lastCall = progressCallback.mock.calls[progressCallback.mock.calls.length - 1][0];
      expect(lastCall.processed).toBe(10);
      expect(lastCall.total).toBe(10);
      expect(lastCall.percentage).toBe(100);
    });
  });

  describe('Metrics Tracking', () => {
    test('should track execution metrics', async () => {
      const tasks = [
        () => Promise.resolve('success'),
        () => Promise.reject(new Error('error'))
      ];
      
      await executor.executeParallel(tasks);
      
      const metrics = executor.getMetrics();
      
      expect(metrics.totalExecuted).toBe(2);
      expect(metrics.totalSucceeded).toBe(1);
      expect(metrics.totalFailed).toBe(1);
      expect(metrics.successRate).toBe('50.00%');
    });

    test('should calculate performance metrics', async () => {
      const tasks = Array(10).fill().map(() => 
        () => new Promise(resolve => setTimeout(() => resolve('done'), 10))
      );
      
      const result = await executor.executeParallel(tasks);
      
      expect(result.metrics.totalTasks).toBe(10);
      expect(result.metrics.successful).toBe(10);
      expect(result.metrics.failed).toBe(0);
      expect(result.metrics.averageTimePerTask).toBeGreaterThan(0);
      expect(parseFloat(result.metrics.tasksPerSecond)).toBeGreaterThan(0);
    });

    test('should reset metrics', () => {
      executor.metrics.totalExecuted = 10;
      executor.metrics.totalSucceeded = 8;
      
      executor.resetMetrics();
      
      expect(executor.metrics.totalExecuted).toBe(0);
      expect(executor.metrics.totalSucceeded).toBe(0);
    });
  });

  describe('Series Execution', () => {
    test('should execute tasks in series', async () => {
      let concurrentCount = 0;
      let maxConcurrent = 0;
      
      const tasks = Array(5).fill().map(() => async () => {
        concurrentCount++;
        maxConcurrent = Math.max(maxConcurrent, concurrentCount);
        await new Promise(resolve => setTimeout(resolve, 10));
        concurrentCount--;
        return 'done';
      });
      
      const result = await executor.executeSeries(tasks);
      
      expect(result.results).toHaveLength(5);
      expect(maxConcurrent).toBe(1); // Series execution
    });

    test('should stop on error when configured', async () => {
      const tasks = [
        () => Promise.resolve(1),
        () => Promise.reject(new Error('stop')),
        () => Promise.resolve(3)
      ];
      
      const result = await executor.executeSeries(tasks, { stopOnError: true });
      
      expect(result.results).toHaveLength(1);
      expect(result.errors).toHaveLength(1);
    });
  });

  describe('MapReduce Pattern', () => {
    test('should perform map-reduce operations', async () => {
      const items = [1, 2, 3, 4, 5];
      const mapFn = (item) => Promise.resolve(item * 2);
      const reduceFn = (acc, val) => acc + val;
      
      const result = await executor.mapReduce(items, mapFn, reduceFn, 0);
      
      expect(result.result).toBe(30); // (1+2+3+4+5) * 2
      expect(result.mapMetrics.successful).toBe(5);
    });

    test('should handle map phase errors', async () => {
      const items = [1, 2, 3];
      const mapFn = (item) => {
        if (item === 2) throw new Error('map error');
        return Promise.resolve(item * 2);
      };
      const reduceFn = (acc, val) => acc + val;
      
      const result = await executor.mapReduce(items, mapFn, reduceFn, 0);
      
      expect(result.result).toBe(8); // (1+3) * 2
      expect(result.errors).toHaveLength(1);
    });
  });

  describe('Rate Limiting', () => {
    test('should enforce rate limits', async () => {
      const rateLimitedExecutor = new ParallelExecutor({
        rateLimit: 5,
        rateLimitWindow: 100
      });
      
      const startTime = Date.now();
      const tasks = Array(10).fill().map(() => () => Promise.resolve('done'));
      
      await rateLimitedExecutor.executeParallel(tasks, { maxConcurrent: 10 });
      
      const duration = Date.now() - startTime;
      expect(duration).toBeGreaterThanOrEqual(100); // Should wait for rate limit window
    });

    test('should track request times for rate limiting', async () => {
      const rateLimitedExecutor = new ParallelExecutor({
        rateLimit: 5,
        rateLimitWindow: 1000
      });
      
      await rateLimitedExecutor.enforceRateLimit(3);
      expect(rateLimitedExecutor.requestTimes).toHaveLength(3);
      
      await rateLimitedExecutor.enforceRateLimit(2);
      expect(rateLimitedExecutor.requestTimes).toHaveLength(5);
    });
  });
});