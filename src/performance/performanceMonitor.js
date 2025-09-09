/**
 * Performance Monitor for tracking operation metrics
 * Provides detailed insights into API call performance and patterns
 */

class PerformanceMonitor {
  constructor(config = {}) {
    this.metrics = new Map();
    this.thresholds = {
      fast: config.fastThreshold || 100,
      slow: config.slowThreshold || 1000,
      verySlow: config.verySlowThreshold || 5000
    };
    this.retentionPeriod = config.retentionPeriod || 3600000; // 1 hour default
    this.aggregationInterval = config.aggregationInterval || 60000; // 1 minute
    
    // Aggregated metrics
    this.hourlyMetrics = new Map();
    this.dailyMetrics = new Map();
    
    // Real-time metrics
    this.realtimeWindow = [];
    this.realtimeWindowSize = config.realtimeWindowSize || 100;
    
    // Start cleanup and aggregation
    if (config.autoCleanup !== false) {
      this.startMaintenance();
    }
  }

  startOperation(name, metadata = {}) {
    const id = `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const operation = {
      id,
      name,
      startTime: Date.now(),
      endTime: null,
      duration: null,
      status: 'running',
      performance: null,
      metadata,
      memory: process.memoryUsage()
    };
    
    this.metrics.set(id, operation);
    return id;
  }

  endOperation(id, status = 'success', metadata = {}) {
    const metric = this.metrics.get(id);
    if (!metric) return null;

    const endTime = Date.now();
    metric.endTime = endTime;
    metric.duration = endTime - metric.startTime;
    metric.status = status;
    metric.endMetadata = metadata;
    metric.endMemory = process.memoryUsage();
    metric.memoryDelta = {
      heapUsed: metric.endMemory.heapUsed - metric.memory.heapUsed,
      external: metric.endMemory.external - metric.memory.external
    };

    // Categorize performance
    if (metric.duration <= this.thresholds.fast) {
      metric.performance = 'fast';
    } else if (metric.duration <= this.thresholds.slow) {
      metric.performance = 'normal';
    } else if (metric.duration <= this.thresholds.verySlow) {
      metric.performance = 'slow';
    } else {
      metric.performance = 'very-slow';
    }

    // Add to realtime window
    this.updateRealtimeWindow(metric);
    
    // Aggregate metrics
    this.aggregateMetric(metric);

    return metric;
  }

  updateRealtimeWindow(metric) {
    this.realtimeWindow.push({
      name: metric.name,
      duration: metric.duration,
      status: metric.status,
      timestamp: metric.endTime
    });
    
    // Keep window size limited
    if (this.realtimeWindow.length > this.realtimeWindowSize) {
      this.realtimeWindow.shift();
    }
  }

  aggregateMetric(metric) {
    // Hourly aggregation
    const hourKey = new Date(metric.startTime).toISOString().substr(0, 13);
    if (!this.hourlyMetrics.has(hourKey)) {
      this.hourlyMetrics.set(hourKey, this.createAggregateEntry());
    }
    this.updateAggregate(this.hourlyMetrics.get(hourKey), metric);
    
    // Daily aggregation
    const dayKey = new Date(metric.startTime).toISOString().substr(0, 10);
    if (!this.dailyMetrics.has(dayKey)) {
      this.dailyMetrics.set(dayKey, this.createAggregateEntry());
    }
    this.updateAggregate(this.dailyMetrics.get(dayKey), metric);
  }

  createAggregateEntry() {
    return {
      count: 0,
      totalDuration: 0,
      minDuration: Infinity,
      maxDuration: 0,
      successCount: 0,
      errorCount: 0,
      performance: {
        fast: 0,
        normal: 0,
        slow: 0,
        'very-slow': 0
      },
      operations: new Map()
    };
  }

  updateAggregate(aggregate, metric) {
    aggregate.count++;
    aggregate.totalDuration += metric.duration;
    aggregate.minDuration = Math.min(aggregate.minDuration, metric.duration);
    aggregate.maxDuration = Math.max(aggregate.maxDuration, metric.duration);
    
    if (metric.status === 'success') {
      aggregate.successCount++;
    } else {
      aggregate.errorCount++;
    }
    
    aggregate.performance[metric.performance]++;
    
    // Track per-operation stats
    if (!aggregate.operations.has(metric.name)) {
      aggregate.operations.set(metric.name, {
        count: 0,
        totalDuration: 0,
        successCount: 0,
        errorCount: 0
      });
    }
    
    const opStats = aggregate.operations.get(metric.name);
    opStats.count++;
    opStats.totalDuration += metric.duration;
    if (metric.status === 'success') {
      opStats.successCount++;
    } else {
      opStats.errorCount++;
    }
  }

  getAverageTime(operationName, timeRange = null) {
    const operations = this.getOperations(operationName, timeRange);
    
    if (operations.length === 0) return 0;
    
    const total = operations.reduce((sum, op) => sum + (op.duration || 0), 0);
    return Math.round(total / operations.length);
  }

  getPercentile(operationName, percentile, timeRange = null) {
    const operations = this.getOperations(operationName, timeRange)
      .filter(op => op.duration)
      .sort((a, b) => a.duration - b.duration);
    
    if (operations.length === 0) return 0;
    
    const index = Math.ceil((percentile / 100) * operations.length) - 1;
    return operations[Math.max(0, index)].duration;
  }

  getOperations(operationName = null, timeRange = null) {
    let operations = Array.from(this.metrics.values());
    
    if (operationName) {
      operations = operations.filter(op => op.name === operationName);
    }
    
    if (timeRange) {
      const now = Date.now();
      const startTime = now - timeRange;
      operations = operations.filter(op => op.startTime >= startTime);
    }
    
    return operations;
  }

  getPerformanceReport(timeRange = null) {
    const report = {
      summary: {
        totalOperations: 0,
        averageDuration: 0,
        medianDuration: 0,
        p95Duration: 0,
        p99Duration: 0,
        successRate: 0,
        performanceBreakdown: {
          fast: 0,
          normal: 0,
          slow: 0,
          'very-slow': 0
        }
      },
      byOperation: {},
      realtimeMetrics: this.getRealtimeMetrics(),
      trends: this.getTrends()
    };
    
    const operations = this.getOperations(null, timeRange);
    
    if (operations.length === 0) return report;
    
    // Summary metrics
    report.summary.totalOperations = operations.length;
    const completed = operations.filter(op => op.duration);
    const successful = completed.filter(op => op.status === 'success');
    
    if (completed.length > 0) {
      const durations = completed.map(op => op.duration).sort((a, b) => a - b);
      report.summary.averageDuration = Math.round(durations.reduce((a, b) => a + b) / durations.length);
      report.summary.medianDuration = durations[Math.floor(durations.length / 2)];
      report.summary.p95Duration = durations[Math.floor(durations.length * 0.95)];
      report.summary.p99Duration = durations[Math.floor(durations.length * 0.99)];
      report.summary.successRate = (successful.length / completed.length * 100).toFixed(2) + '%';
      
      // Performance breakdown
      completed.forEach(op => {
        if (op.performance) {
          report.summary.performanceBreakdown[op.performance]++;
        }
      });
    }
    
    // Group by operation name
    const grouped = operations.reduce((acc, op) => {
      if (!acc[op.name]) {
        acc[op.name] = [];
      }
      acc[op.name].push(op);
      return acc;
    }, {});
    
    // Calculate per-operation metrics
    for (const [name, ops] of Object.entries(grouped)) {
      const completed = ops.filter(op => op.duration);
      const successful = completed.filter(op => op.status === 'success');
      
      report.byOperation[name] = {
        totalCalls: ops.length,
        averageTime: this.getAverageTime(name, timeRange),
        medianTime: this.getPercentile(name, 50, timeRange),
        p95Time: this.getPercentile(name, 95, timeRange),
        p99Time: this.getPercentile(name, 99, timeRange),
        successRate: completed.length > 0 
          ? (successful.length / completed.length * 100).toFixed(2) + '%'
          : '0%',
        performance: {
          fast: completed.filter(op => op.performance === 'fast').length,
          normal: completed.filter(op => op.performance === 'normal').length,
          slow: completed.filter(op => op.performance === 'slow').length,
          'very-slow': completed.filter(op => op.performance === 'very-slow').length
        }
      };
    }
    
    return report;
  }

  getRealtimeMetrics() {
    if (this.realtimeWindow.length === 0) {
      return {
        throughput: 0,
        averageLatency: 0,
        errorRate: 0
      };
    }
    
    const now = Date.now();
    const windowStart = this.realtimeWindow[0].timestamp;
    const windowDuration = (now - windowStart) / 1000; // in seconds
    
    const throughput = windowDuration > 0 
      ? (this.realtimeWindow.length / windowDuration).toFixed(2)
      : 0;
    
    const totalLatency = this.realtimeWindow.reduce((sum, m) => sum + m.duration, 0);
    const averageLatency = Math.round(totalLatency / this.realtimeWindow.length);
    
    const errors = this.realtimeWindow.filter(m => m.status !== 'success').length;
    const errorRate = (errors / this.realtimeWindow.length * 100).toFixed(2);
    
    return {
      throughput: throughput + ' ops/sec',
      averageLatency: averageLatency + ' ms',
      errorRate: errorRate + '%',
      windowSize: this.realtimeWindow.length
    };
  }

  getTrends() {
    const trends = {
      hourly: [],
      daily: []
    };
    
    // Get last 24 hours
    const now = new Date();
    for (let i = 23; i >= 0; i--) {
      const hour = new Date(now.getTime() - i * 3600000);
      const hourKey = hour.toISOString().substr(0, 13);
      const data = this.hourlyMetrics.get(hourKey);
      
      if (data) {
        trends.hourly.push({
          hour: hourKey,
          count: data.count,
          averageDuration: data.count > 0 ? Math.round(data.totalDuration / data.count) : 0,
          successRate: data.count > 0 ? (data.successCount / data.count * 100).toFixed(2) : 0
        });
      }
    }
    
    // Get last 7 days
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now.getTime() - i * 86400000);
      const dayKey = day.toISOString().substr(0, 10);
      const data = this.dailyMetrics.get(dayKey);
      
      if (data) {
        trends.daily.push({
          day: dayKey,
          count: data.count,
          averageDuration: data.count > 0 ? Math.round(data.totalDuration / data.count) : 0,
          successRate: data.count > 0 ? (data.successCount / data.count * 100).toFixed(2) : 0
        });
      }
    }
    
    return trends;
  }

  getSlowestOperations(limit = 10) {
    return Array.from(this.metrics.values())
      .filter(op => op.duration)
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit)
      .map(op => ({
        id: op.id,
        name: op.name,
        duration: op.duration,
        status: op.status,
        timestamp: new Date(op.startTime).toISOString(),
        metadata: op.metadata
      }));
  }

  getErrorOperations(limit = 10) {
    return Array.from(this.metrics.values())
      .filter(op => op.status !== 'success' && op.status !== 'running')
      .sort((a, b) => b.startTime - a.startTime)
      .slice(0, limit)
      .map(op => ({
        id: op.id,
        name: op.name,
        duration: op.duration,
        status: op.status,
        timestamp: new Date(op.startTime).toISOString(),
        metadata: op.metadata,
        endMetadata: op.endMetadata
      }));
  }

  clearOldMetrics(olderThanMs = null) {
    const cutoff = Date.now() - (olderThanMs || this.retentionPeriod);
    let cleared = 0;
    
    for (const [id, metric] of this.metrics.entries()) {
      if (metric.startTime < cutoff && metric.status !== 'running') {
        this.metrics.delete(id);
        cleared++;
      }
    }
    
    // Clear old aggregated metrics
    for (const [key, data] of this.hourlyMetrics.entries()) {
      const hourTime = new Date(key + ':00:00').getTime();
      if (hourTime < cutoff) {
        this.hourlyMetrics.delete(key);
      }
    }
    
    for (const [key, data] of this.dailyMetrics.entries()) {
      const dayTime = new Date(key + 'T00:00:00').getTime();
      if (dayTime < cutoff - 86400000 * 7) { // Keep daily metrics for 7 days
        this.dailyMetrics.delete(key);
      }
    }
    
    return cleared;
  }

  startMaintenance() {
    // Cleanup old metrics periodically
    this.cleanupInterval = setInterval(() => {
      this.clearOldMetrics();
    }, this.aggregationInterval);
  }

  stopMaintenance() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  reset() {
    this.metrics.clear();
    this.hourlyMetrics.clear();
    this.dailyMetrics.clear();
    this.realtimeWindow = [];
  }

  exportMetrics() {
    return {
      metrics: Array.from(this.metrics.entries()).map(([id, metric]) => ({
        ...metric,
        id
      })),
      hourlyMetrics: Array.from(this.hourlyMetrics.entries()).map(([key, data]) => ({
        hour: key,
        ...data,
        operations: Array.from(data.operations.entries())
      })),
      dailyMetrics: Array.from(this.dailyMetrics.entries()).map(([key, data]) => ({
        day: key,
        ...data,
        operations: Array.from(data.operations.entries())
      })),
      realtimeWindow: this.realtimeWindow
    };
  }
}

export default PerformanceMonitor;