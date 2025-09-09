/**
 * Cache Warmer for preloading frequently accessed data
 * Proactively fetches and caches common queries to improve response times
 */

import CacheStrategies from './cacheStrategies.js';

class CacheWarmer {
  constructor(cacheManager, outreachClient, config = {}) {
    this.cacheManager = cacheManager;
    this.outreachClient = outreachClient;
    this.strategies = new CacheStrategies();
    
    this.config = {
      enabled: config.enabled !== false,
      warmOnStartup: config.warmOnStartup !== false,
      warmingInterval: config.warmingInterval || 300000, // 5 minutes
      maxConcurrent: config.maxConcurrent || 3,
      priorities: config.priorities || ['high', 'medium'],
      customQueries: config.customQueries || []
    };
    
    this.warmingStats = {
      lastWarmed: null,
      totalWarmed: 0,
      failedWarmings: 0,
      averageWarmingTime: 0
    };
    
    this.warmingInterval = null;
    this.isWarming = false;
  }

  async start() {
    if (!this.config.enabled) {
      console.log('Cache warming is disabled');
      return;
    }
    
    // Initial warming on startup
    if (this.config.warmOnStartup) {
      await this.warmCache();
    }
    
    // Schedule periodic warming
    this.warmingInterval = setInterval(async () => {
      if (!this.isWarming) {
        await this.warmCache();
      }
    }, this.config.warmingInterval);
    
    console.log('Cache warmer started with interval:', this.config.warmingInterval / 1000, 'seconds');
  }

  stop() {
    if (this.warmingInterval) {
      clearInterval(this.warmingInterval);
      this.warmingInterval = null;
    }
    console.log('Cache warmer stopped');
  }

  async warmCache(options = {}) {
    if (this.isWarming) {
      console.log('Cache warming already in progress');
      return { skipped: true };
    }
    
    this.isWarming = true;
    const startTime = Date.now();
    const results = {
      warmed: [],
      failed: [],
      skipped: []
    };
    
    try {
      // Get operations to warm based on priority
      const priorities = options.priorities || this.config.priorities;
      const operations = this.getOperationsToWarm(priorities);
      
      // Add custom queries
      const customQueries = options.customQueries || this.config.customQueries;
      
      // Warm standard operations
      for (const operation of operations) {
        try {
          const warmed = await this.warmOperation(operation);
          if (warmed) {
            results.warmed.push(operation);
          } else {
            results.skipped.push(operation);
          }
        } catch (error) {
          results.failed.push({ operation, error: error.message });
          this.warmingStats.failedWarmings++;
        }
      }
      
      // Warm custom queries
      for (const query of customQueries) {
        try {
          await this.warmCustomQuery(query);
          results.warmed.push(`custom:${query.name || query.operation}`);
        } catch (error) {
          results.failed.push({ 
            operation: `custom:${query.name || query.operation}`, 
            error: error.message 
          });
        }
      }
      
      // Warm frequently accessed items based on cache stats
      const topKeys = this.cacheManager.getTopAccessedKeys(10);
      for (const { key, count } of topKeys) {
        if (count > 5 && !this.cacheManager.cache.has(key)) {
          // Re-fetch frequently accessed but expired items
          const [operation] = key.split(':');
          try {
            await this.warmOperationByKey(key, operation);
            results.warmed.push(`frequent:${operation}`);
          } catch (error) {
            // Silently skip errors for frequent items
          }
        }
      }
      
    } finally {
      this.isWarming = false;
      
      // Update stats
      const duration = Date.now() - startTime;
      this.warmingStats.lastWarmed = new Date().toISOString();
      this.warmingStats.totalWarmed += results.warmed.length;
      
      // Update average warming time
      const totalTime = this.warmingStats.averageWarmingTime * this.warmingStats.totalWarmed;
      this.warmingStats.averageWarmingTime = Math.round(
        (totalTime + duration) / (this.warmingStats.totalWarmed || 1)
      );
      
      console.log(`Cache warming completed in ${duration}ms:`, {
        warmed: results.warmed.length,
        failed: results.failed.length,
        skipped: results.skipped.length
      });
    }
    
    return results;
  }

  getOperationsToWarm(priorities) {
    const operations = [];
    
    for (const priority of priorities) {
      operations.push(...this.strategies.getWarmingOperations(priority));
    }
    
    return [...new Set(operations)]; // Remove duplicates
  }

  async warmOperation(operation) {
    // Check if already cached
    const cacheKey = this.strategies.generateCacheKey(operation, {});
    if (this.cacheManager.cache.has(cacheKey)) {
      const cached = this.cacheManager.cache.get(cacheKey);
      if (!this.cacheManager.isExpired(cached, Date.now())) {
        return false; // Already cached and not expired
      }
    }
    
    // Define default warming queries for each operation
    const warmingQueries = {
      list_sequences: { limit: 50 },
      list_personas: { limit: 50 },
      list_job_roles: { limit: 50 },
      list_accounts: { limit: 25 },
      list_opportunity_stages: { limit: 50 },
      list_prospects: { limit: 25 }
    };
    
    const args = warmingQueries[operation] || { limit: 25 };
    
    // Fetch and cache the data
    await this.fetchAndCache(operation, args);
    return true;
  }

  async warmOperationByKey(key, operation) {
    // Parse args from key if possible
    const [, argsJson] = key.split(':', 2);
    let args = {};
    
    try {
      args = JSON.parse(argsJson);
    } catch {
      // If parsing fails, use default args
      args = { limit: 25 };
    }
    
    await this.fetchAndCache(operation, args);
  }

  async warmCustomQuery(query) {
    const { operation, args = {}, name } = query;
    
    if (!operation) {
      throw new Error('Custom query must specify an operation');
    }
    
    await this.fetchAndCache(operation, args, {
      customName: name,
      ttl: query.ttl
    });
  }

  async fetchAndCache(operation, args, options = {}) {
    const cacheKey = this.strategies.generateCacheKey(operation, args);
    const ttl = options.ttl || this.strategies.getTTL(operation);
    
    // Create fetch function based on operation
    const fetchFunction = async () => {
      // This is a simplified version - in production, you'd call the actual API
      const response = await this.makeAPICall(operation, args);
      return response;
    };
    
    // Use cache manager to fetch and store
    const result = await this.cacheManager.get(cacheKey, fetchFunction, {
      ttl,
      skipCache: false
    });
    
    return result;
  }

  async makeAPICall(operation, args) {
    // Map operations to API endpoints
    const endpointMap = {
      list_sequences: '/sequences',
      list_personas: '/personas',
      list_job_roles: '/jobRoles',
      list_accounts: '/accounts',
      list_opportunity_stages: '/opportunityStages',
      list_prospects: '/prospects',
      list_mailings: '/mailings',
      list_tasks: '/tasks'
    };
    
    const endpoint = endpointMap[operation];
    if (!endpoint) {
      throw new Error(`Unknown operation for warming: ${operation}`);
    }
    
    // Build parameters
    const params = { 'page[size]': args.limit || 25 };
    
    // Add filters based on args
    Object.keys(args).forEach(key => {
      if (key !== 'limit') {
        params[`filter[${key}]`] = args[key];
      }
    });
    
    // Make the actual API call
    const response = await this.outreachClient.get(endpoint, { params });
    return response.data;
  }

  // Warm cache with commonly searched prospects
  async warmCommonProspects(commonSearches = []) {
    const results = [];
    
    const defaultSearches = [
      { firstName: 'John', lastName: 'Smith' },
      { firstName: 'Sarah', lastName: 'Johnson' },
      { company: 'Microsoft' },
      { company: 'Google' },
      { title: 'CEO' },
      { title: 'VP Sales' }
    ];
    
    const searches = commonSearches.length > 0 ? commonSearches : defaultSearches;
    
    for (const search of searches) {
      try {
        const cacheKey = this.strategies.generateCacheKey('search_prospects', search);
        
        if (!this.cacheManager.cache.has(cacheKey)) {
          await this.fetchAndCache('search_prospects', search);
          results.push({ search, status: 'warmed' });
        } else {
          results.push({ search, status: 'already_cached' });
        }
      } catch (error) {
        results.push({ search, status: 'failed', error: error.message });
      }
    }
    
    return results;
  }

  // Analyze cache patterns to determine what to warm
  async analyzeAndWarm() {
    const stats = this.cacheManager.getStats();
    const topKeys = stats.topKeys;
    
    // Identify patterns in top accessed keys
    const patterns = this.identifyPatterns(topKeys);
    
    // Warm similar queries based on patterns
    for (const pattern of patterns) {
      await this.warmPattern(pattern);
    }
    
    return patterns;
  }

  identifyPatterns(topKeys) {
    const patterns = [];
    const operations = {};
    
    // Group by operation
    for (const { key, count } of topKeys) {
      const [operation] = key.split(':');
      if (!operations[operation]) {
        operations[operation] = [];
      }
      operations[operation].push({ key, count });
    }
    
    // Analyze each operation group
    for (const [operation, keys] of Object.entries(operations)) {
      if (keys.length >= 2) {
        patterns.push({
          operation,
          frequency: keys.reduce((sum, k) => sum + k.count, 0),
          variations: keys.length
        });
      }
    }
    
    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  async warmPattern(pattern) {
    // Warm variations of the pattern
    const { operation } = pattern;
    
    // Generate variations based on operation type
    const variations = this.generateVariations(operation);
    
    for (const args of variations) {
      try {
        await this.fetchAndCache(operation, args);
      } catch (error) {
        // Silently skip errors in pattern warming
      }
    }
  }

  generateVariations(operation) {
    // Generate common variations for different operations
    const variationMap = {
      search_prospects: [
        { limit: 25 },
        { limit: 50 },
        { limit: 100 }
      ],
      list_sequences: [
        { limit: 25 },
        { limit: 50 },
        { limit: 100 }
      ],
      list_accounts: [
        { limit: 10 },
        { limit: 25 },
        { limit: 50 }
      ]
    };
    
    return variationMap[operation] || [{ limit: 25 }];
  }

  getStats() {
    return {
      ...this.warmingStats,
      isWarming: this.isWarming,
      warmingEnabled: this.config.enabled,
      warmingInterval: this.config.warmingInterval,
      nextWarmingIn: this.getNextWarmingTime()
    };
  }

  getNextWarmingTime() {
    if (!this.warmingInterval || !this.warmingStats.lastWarmed) {
      return null;
    }
    
    const lastWarmed = new Date(this.warmingStats.lastWarmed).getTime();
    const nextWarming = lastWarmed + this.config.warmingInterval;
    const now = Date.now();
    
    const timeRemaining = Math.max(0, nextWarming - now);
    return Math.round(timeRemaining / 1000); // Return in seconds
  }

  // Manual trigger for cache warming
  async warmSpecific(operations, args = {}) {
    const results = [];
    
    for (const operation of operations) {
      try {
        await this.fetchAndCache(operation, args);
        results.push({ operation, status: 'success' });
      } catch (error) {
        results.push({ operation, status: 'error', error: error.message });
      }
    }
    
    return results;
  }
}

export default CacheWarmer;