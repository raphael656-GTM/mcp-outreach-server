/**
 * Parallel Executor for optimized batch processing
 * Handles concurrent API requests with retry logic and performance optimization
 */

class ParallelExecutor {
  constructor(config = {}) {
    this.maxConcurrent = config.maxConcurrent || 5;
    this.batchSize = config.batchSize || 10;
    this.timeout = config.timeout || 30000;
    this.retryLimit = config.retryLimit || 3;
    this.retryDelay = config.retryDelay || 100;
    this.adaptiveConcurrency = config.adaptiveConcurrency !== false;
    
    // Performance tracking
    this.metrics = {
      totalExecuted: 0,
      totalSucceeded: 0,
      totalFailed: 0,
      totalRetries: 0,
      averageTime: 0,
      lastExecutionTime: 0
    };
    
    // Rate limiting
    this.rateLimit = config.rateLimit || null;
    this.rateLimitWindow = config.rateLimitWindow || 1000;
    this.requestTimes = [];
  }

  async executeParallel(tasks, options = {}) {
    const results = [];
    const errors = [];
    const startTime = Date.now();
    
    // Override defaults with options
    const maxConcurrent = options.maxConcurrent || this.maxConcurrent;
    const batchSize = options.batchSize || this.batchSize;
    const timeout = options.timeout || this.timeout;
    const progressCallback = options.progressCallback;
    
    // Adaptive concurrency based on task count
    const optimalConcurrency = this.adaptiveConcurrency 
      ? this.getOptimalConcurrency(tasks.length, maxConcurrent)
      : maxConcurrent;
    
    // Create batches
    const batches = this.createBatches(tasks, batchSize);
    const totalTasks = tasks.length;
    let processedCount = 0;
    
    // Process batches with concurrency limit
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      
      // Apply rate limiting if configured
      if (this.rateLimit) {
        await this.enforceRateLimit(batch.length);
      }
      
      const batchResults = await this.processBatch(
        batch,
        optimalConcurrency,
        timeout
      );
      
      results.push(...batchResults.successful);
      errors.push(...batchResults.failed);
      processedCount += batch.length;
      
      // Progress callback
      if (progressCallback) {
        progressCallback({
          processed: processedCount,
          total: totalTasks,
          percentage: Math.round((processedCount / totalTasks) * 100),
          batchNumber: batchIndex + 1,
          totalBatches: batches.length,
          currentResults: results.length,
          currentErrors: errors.length
        });
      }
      
      // Check timeout
      if (Date.now() - startTime > timeout) {
        errors.push({
          error: new Error('Overall timeout exceeded'),
          message: 'Overall timeout exceeded',
          remainingTasks: totalTasks - processedCount
        });
        break;
      }
    }
    
    // Update metrics
    const duration = Date.now() - startTime;
    this.updateMetrics(results.length, errors.length, duration);
    
    return {
      results,
      errors,
      duration,
      successRate: totalTasks > 0 ? results.length / totalTasks : 0,
      metrics: {
        totalTasks,
        successful: results.length,
        failed: errors.length,
        averageTimePerTask: totalTasks > 0 ? Math.round(duration / totalTasks) : 0,
        tasksPerSecond: duration > 0 ? (totalTasks / (duration / 1000)).toFixed(2) : 0,
        concurrencyUsed: optimalConcurrency
      }
    };
  }

  async processBatch(batch, maxConcurrent, timeout) {
    const successful = [];
    const failed = [];
    
    // Process with limited concurrency
    const chunks = this.createChunks(batch, maxConcurrent);
    
    for (const chunk of chunks) {
      const promises = chunk.map(task => 
        this.executeWithRetry(task, timeout)
          .then(result => ({ status: 'success', result, task }))
          .catch(error => ({ status: 'error', error, task }))
      );
      
      const outcomes = await Promise.allSettled(promises);
      
      for (const outcome of outcomes) {
        if (outcome.status === 'fulfilled') {
          if (outcome.value.status === 'success') {
            successful.push(outcome.value.result);
          } else {
            failed.push({
              error: outcome.value.error,
              message: outcome.value.error?.message || 'Unknown error',
              task: outcome.value.task
            });
          }
        } else {
          failed.push({
            error: outcome.reason,
            message: outcome.reason?.message || 'Promise rejected',
            task: null
          });
        }
      }
    }
    
    return { successful, failed };
  }

  async executeWithRetry(task, timeout, retries = 0) {
    const startTime = Date.now();
    
    try {
      // Create a timeout promise
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Task timeout')), timeout);
      });
      
      // Race between task and timeout
      const result = await Promise.race([
        Promise.resolve(task()),
        timeoutPromise
      ]);
      
      return result;
    } catch (error) {
      // Check if we should retry
      if (retries < this.retryLimit && this.shouldRetry(error)) {
        this.metrics.totalRetries++;
        
        // Exponential backoff with jitter
        const delay = this.calculateRetryDelay(retries);
        await this.sleep(delay);
        
        return this.executeWithRetry(task, timeout - (Date.now() - startTime), retries + 1);
      }
      
      // Add retry count to error for debugging
      error.retries = retries;
      throw error;
    }
  }

  shouldRetry(error) {
    // Retry on network errors or rate limiting
    const retryableErrors = [
      'ECONNRESET',
      'ETIMEDOUT',
      'ENOTFOUND',
      'ECONNREFUSED',
      'Task timeout'
    ];
    
    const errorMessage = error.message || '';
    const errorCode = error.code || '';
    
    // Check for retryable error codes
    if (retryableErrors.some(code => errorCode.includes(code))) {
      return true;
    }
    
    // Check for rate limiting (429 status)
    if (error.response?.status === 429) {
      return true;
    }
    
    // Check for temporary server errors (5xx)
    if (error.response?.status >= 500 && error.response?.status < 600) {
      return true;
    }
    
    return false;
  }

  calculateRetryDelay(retryCount) {
    // Exponential backoff with jitter
    const baseDelay = this.retryDelay;
    const exponentialDelay = baseDelay * Math.pow(2, retryCount);
    const jitter = Math.random() * exponentialDelay * 0.1; // 10% jitter
    return Math.min(exponentialDelay + jitter, 10000); // Max 10 seconds
  }

  getOptimalConcurrency(taskCount, maxConcurrent) {
    // Adaptive concurrency based on task count
    if (taskCount <= 10) return Math.min(3, maxConcurrent);
    if (taskCount <= 50) return Math.min(5, maxConcurrent);
    if (taskCount <= 100) return Math.min(10, maxConcurrent);
    if (taskCount <= 500) return Math.min(15, maxConcurrent);
    return maxConcurrent;
  }

  createBatches(items, batchSize) {
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  createChunks(items, chunkSize) {
    const chunks = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      chunks.push(items.slice(i, i + chunkSize));
    }
    return chunks;
  }

  async enforceRateLimit(requestCount) {
    if (!this.rateLimit) return;
    
    const now = Date.now();
    
    // Remove old request times outside the window
    this.requestTimes = this.requestTimes.filter(
      time => now - time < this.rateLimitWindow
    );
    
    // Check if we need to wait
    if (this.requestTimes.length + requestCount > this.rateLimit) {
      const oldestRequest = this.requestTimes[0];
      const waitTime = this.rateLimitWindow - (now - oldestRequest) + 100; // Add 100ms buffer
      
      if (waitTime > 0) {
        await this.sleep(waitTime);
        // Recursive call to recheck after waiting
        return this.enforceRateLimit(requestCount);
      }
    }
    
    // Record new request times
    for (let i = 0; i < requestCount; i++) {
      this.requestTimes.push(now);
    }
  }

  updateMetrics(succeeded, failed, duration) {
    this.metrics.totalExecuted += succeeded + failed;
    this.metrics.totalSucceeded += succeeded;
    this.metrics.totalFailed += failed;
    this.metrics.lastExecutionTime = duration;
    
    // Update rolling average
    const totalTime = this.metrics.averageTime * (this.metrics.totalExecuted - succeeded - failed) + duration;
    this.metrics.averageTime = Math.round(totalTime / this.metrics.totalExecuted);
  }

  getMetrics() {
    return {
      ...this.metrics,
      successRate: this.metrics.totalExecuted > 0 
        ? (this.metrics.totalSucceeded / this.metrics.totalExecuted * 100).toFixed(2) + '%'
        : '0%',
      retryRate: this.metrics.totalExecuted > 0
        ? (this.metrics.totalRetries / this.metrics.totalExecuted * 100).toFixed(2) + '%'
        : '0%'
    };
  }

  resetMetrics() {
    this.metrics = {
      totalExecuted: 0,
      totalSucceeded: 0,
      totalFailed: 0,
      totalRetries: 0,
      averageTime: 0,
      lastExecutionTime: 0
    };
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Execute tasks in series (useful for dependent operations)
  async executeSeries(tasks, options = {}) {
    const results = [];
    const errors = [];
    const startTime = Date.now();
    const progressCallback = options.progressCallback;
    
    for (let i = 0; i < tasks.length; i++) {
      try {
        const result = await this.executeWithRetry(tasks[i], options.timeout || this.timeout);
        results.push(result);
        
        if (progressCallback) {
          progressCallback({
            processed: i + 1,
            total: tasks.length,
            percentage: Math.round(((i + 1) / tasks.length) * 100)
          });
        }
      } catch (error) {
        errors.push({
          error,
          message: error.message || 'Unknown error',
          index: i
        });
        
        if (options.stopOnError) {
          break;
        }
      }
    }
    
    return {
      results,
      errors,
      duration: Date.now() - startTime,
      successRate: tasks.length > 0 ? results.length / tasks.length : 0
    };
  }

  // Map-reduce pattern for data processing
  async mapReduce(items, mapFn, reduceFn, initialValue, options = {}) {
    // Map phase - process items in parallel
    const mapTasks = items.map(item => () => mapFn(item));
    const mapResults = await this.executeParallel(mapTasks, options);
    
    if (mapResults.errors.length > 0 && options.stopOnError) {
      throw new Error(`Map phase failed with ${mapResults.errors.length} errors`);
    }
    
    // Reduce phase - aggregate results
    const reduceResult = mapResults.results.reduce(reduceFn, initialValue);
    
    return {
      result: reduceResult,
      mapMetrics: mapResults.metrics,
      errors: mapResults.errors
    };
  }
}

export default ParallelExecutor;