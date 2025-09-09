/**
 * Cache Strategies for different types of Outreach operations
 * Defines TTL, invalidation patterns, and cache key generation for various endpoints
 */

class CacheStrategies {
  constructor() {
    // Define TTL strategies for different operation types
    this.strategies = {
      // Search operations - shorter TTL as data changes frequently
      search_prospects: {
        ttl: 300000, // 5 minutes
        keyFields: ['firstName', 'lastName', 'email', 'company', 'title', 'accountName'],
        invalidateOn: ['prospect_update', 'prospect_create', 'prospect_delete']
      },
      bulk_search_prospects: {
        ttl: 600000, // 10 minutes
        keyFields: ['prospects', 'fastMode'],
        invalidateOn: ['prospect_update', 'prospect_create', 'prospect_delete'],
        maxSize: 100 // Limit bulk search cache entries
      },
      search_prospects_with_fallback: {
        ttl: 300000, // 5 minutes
        keyFields: ['firstName', 'lastName', 'email', 'company', 'title'],
        invalidateOn: ['prospect_update', 'prospect_create']
      },
      
      // List operations - moderate TTL
      list_sequences: {
        ttl: 600000, // 10 minutes
        keyFields: ['limit', 'name'],
        invalidateOn: ['sequence_create', 'sequence_update', 'sequence_delete']
      },
      list_prospects: {
        ttl: 300000, // 5 minutes
        keyFields: ['limit', 'accountId'],
        invalidateOn: ['prospect_create', 'prospect_update', 'prospect_delete']
      },
      list_accounts: {
        ttl: 900000, // 15 minutes
        keyFields: ['limit', 'name', 'domain'],
        invalidateOn: ['account_create', 'account_update', 'account_delete']
      },
      
      // Get operations - longer TTL for specific records
      get_prospect: {
        ttl: 600000, // 10 minutes
        keyFields: ['id'],
        invalidateOn: ['prospect_update', 'prospect_delete'],
        invalidateKey: (args) => `prospect:${args.id}`
      },
      get_sequence: {
        ttl: 900000, // 15 minutes
        keyFields: ['id'],
        invalidateOn: ['sequence_update', 'sequence_delete'],
        invalidateKey: (args) => `sequence:${args.id}`
      },
      get_account: {
        ttl: 1800000, // 30 minutes
        keyFields: ['id'],
        invalidateOn: ['account_update', 'account_delete'],
        invalidateKey: (args) => `account:${args.id}`
      },
      
      // Reference data - longer TTL
      list_personas: {
        ttl: 3600000, // 1 hour
        keyFields: ['limit'],
        invalidateOn: ['persona_create', 'persona_update']
      },
      list_job_roles: {
        ttl: 3600000, // 1 hour
        keyFields: ['limit'],
        invalidateOn: ['job_role_update']
      },
      list_opportunity_stages: {
        ttl: 3600000, // 1 hour
        keyFields: ['limit'],
        invalidateOn: ['opportunity_stage_update']
      },
      
      // Frequently changing data - shorter TTL
      list_mailings: {
        ttl: 120000, // 2 minutes
        keyFields: ['limit', 'sequenceId'],
        invalidateOn: ['mailing_create', 'mailing_update']
      },
      list_tasks: {
        ttl: 60000, // 1 minute
        keyFields: ['limit', 'prospectId', 'dueAt'],
        invalidateOn: ['task_create', 'task_update', 'task_complete']
      },
      
      // No cache for write operations
      create_prospect: { ttl: 0, cache: false },
      update_prospect: { ttl: 0, cache: false },
      delete_prospect: { ttl: 0, cache: false },
      create_sequence: { ttl: 0, cache: false },
      update_sequence: { ttl: 0, cache: false },
      delete_sequence: { ttl: 0, cache: false }
    };
    
    // Define cache warming priorities
    this.warmingPriorities = {
      high: [
        'list_sequences',
        'list_personas',
        'list_job_roles'
      ],
      medium: [
        'list_accounts',
        'list_opportunity_stages'
      ],
      low: [
        'list_prospects',
        'list_mailings'
      ]
    };
  }

  getStrategy(operation) {
    return this.strategies[operation] || {
      ttl: 300000, // Default 5 minutes
      keyFields: [],
      cache: true
    };
  }

  shouldCache(operation) {
    const strategy = this.getStrategy(operation);
    return strategy.cache !== false && strategy.ttl > 0;
  }

  getTTL(operation, customTTL = null) {
    if (customTTL !== null && customTTL !== undefined) {
      return customTTL;
    }
    
    const strategy = this.getStrategy(operation);
    return strategy.ttl || 300000;
  }

  generateCacheKey(operation, args = {}) {
    const strategy = this.getStrategy(operation);
    
    // Don't cache if strategy says not to
    if (strategy.cache === false) {
      return null;
    }
    
    // Extract only relevant fields for cache key
    const keyData = {};
    
    if (strategy.keyFields && strategy.keyFields.length > 0) {
      for (const field of strategy.keyFields) {
        if (args[field] !== undefined) {
          keyData[field] = args[field];
        }
      }
    } else {
      // Use all args if no specific fields defined
      Object.assign(keyData, args);
    }
    
    // Sort keys for consistency
    const sortedKey = this.sortObject(keyData);
    return `${operation}:${JSON.stringify(sortedKey)}`;
  }

  sortObject(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    
    if (Array.isArray(obj)) {
      return obj.map(item => this.sortObject(item));
    }
    
    return Object.keys(obj)
      .sort()
      .reduce((sorted, key) => {
        sorted[key] = this.sortObject(obj[key]);
        return sorted;
      }, {});
  }

  getInvalidationPatterns(operation, args = {}) {
    const strategy = this.getStrategy(operation);
    const patterns = [];
    
    if (strategy.invalidateOn) {
      patterns.push(...strategy.invalidateOn);
    }
    
    if (strategy.invalidateKey) {
      patterns.push(strategy.invalidateKey(args));
    }
    
    return patterns;
  }

  getCacheableOperations() {
    return Object.entries(this.strategies)
      .filter(([op, strategy]) => strategy.cache !== false && strategy.ttl > 0)
      .map(([op]) => op);
  }

  getWarmingOperations(priority = 'all') {
    if (priority === 'all') {
      return [
        ...this.warmingPriorities.high,
        ...this.warmingPriorities.medium,
        ...this.warmingPriorities.low
      ];
    }
    
    return this.warmingPriorities[priority] || [];
  }

  // Determine if cache should be invalidated based on operation
  shouldInvalidate(performedOperation, cachedOperation) {
    const cachedStrategy = this.getStrategy(cachedOperation);
    
    if (!cachedStrategy.invalidateOn) {
      return false;
    }
    
    // Check if the performed operation should invalidate this cache
    return cachedStrategy.invalidateOn.includes(performedOperation);
  }

  // Get all operations that should be invalidated when a specific operation is performed
  getOperationsToInvalidate(performedOperation) {
    const toInvalidate = [];
    
    for (const [operation, strategy] of Object.entries(this.strategies)) {
      if (strategy.invalidateOn && strategy.invalidateOn.includes(performedOperation)) {
        toInvalidate.push(operation);
      }
    }
    
    return toInvalidate;
  }

  // Adaptive TTL based on access patterns
  getAdaptiveTTL(operation, accessCount, lastAccessTime) {
    const baseTTL = this.getTTL(operation);
    const now = Date.now();
    const timeSinceLastAccess = now - lastAccessTime;
    
    // If frequently accessed, increase TTL
    if (accessCount > 10 && timeSinceLastAccess < 60000) {
      return Math.min(baseTTL * 2, 3600000); // Max 1 hour
    }
    
    // If rarely accessed, decrease TTL
    if (accessCount < 3 && timeSinceLastAccess > 300000) {
      return Math.max(baseTTL / 2, 60000); // Min 1 minute
    }
    
    return baseTTL;
  }

  // Get cache configuration for performance tuning
  getCacheConfig(operation) {
    const strategy = this.getStrategy(operation);
    
    return {
      operation,
      ttl: strategy.ttl,
      ttlMinutes: strategy.ttl ? (strategy.ttl / 60000).toFixed(1) : 0,
      cacheable: this.shouldCache(operation),
      keyFields: strategy.keyFields || [],
      invalidationTriggers: strategy.invalidateOn || [],
      maxSize: strategy.maxSize,
      priority: this.getWarmingPriority(operation)
    };
  }

  getWarmingPriority(operation) {
    for (const [priority, ops] of Object.entries(this.warmingPriorities)) {
      if (ops.includes(operation)) {
        return priority;
      }
    }
    return 'none';
  }

  // Export configuration for documentation
  exportConfiguration() {
    const config = {};
    
    for (const operation of Object.keys(this.strategies)) {
      config[operation] = this.getCacheConfig(operation);
    }
    
    return {
      strategies: config,
      warmingPriorities: this.warmingPriorities,
      defaultTTL: 300000,
      cacheableOperations: this.getCacheableOperations()
    };
  }
}

export default CacheStrategies;