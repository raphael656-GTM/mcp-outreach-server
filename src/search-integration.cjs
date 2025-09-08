/**
 * Search Integration Module
 * Integrates the new modular search strategy system with the MCP server
 */

const { SearchStrategyManager } = require('./search-strategies.cjs');

class SearchIntegration {
  constructor() {
    this.strategyManager = new SearchStrategyManager();
    this.performanceMetrics = {
      totalSearches: 0,
      successfulSearches: 0,
      averageResponseTime: 0,
      strategyPerformance: {}
    };
  }

  /**
   * Main search method that replaces the old searchProspects implementation
   */
  async searchProspects(args, outreachClient) {
    const startTime = Date.now();
    
    try {
      // Convert args to standard prospect format
      const prospect = this.normalizeSearchInput(args);
      
      // Execute search with strategy manager
      const result = await this.strategyManager.executeSearch(
        prospect,
        outreachClient,
        {
          useCache: true,
          fastMode: false,
          includeAlternatives: true,
          matchThreshold: 0.7,
          parallel: false
        }
      );
      
      // Update metrics
      this.updateMetrics(result, Date.now() - startTime);
      
      // Format result for MCP response
      return this.formatSearchResult(result);
    } catch (error) {
      console.error('Search error:', error);
      throw error;
    }
  }

  /**
   * Bulk search implementation using the new strategy system
   */
  async bulkSearchProspects(args, outreachClient) {
    const startTime = Date.now();
    const { prospects, concurrency = 10, fastMode = false, matchThreshold = 0.7 } = args;
    
    try {
      // Normalize all prospect inputs
      const normalizedProspects = prospects.map(p => this.normalizeSearchInput(p));
      
      // Progress callback for large lists
      const progressCallback = prospects.length >= 50 
        ? (processed, total) => {
            if (processed % 25 === 0) {
              console.log(`Progress: ${processed}/${total} prospects processed (${Math.round(processed/total*100)}%)`);
            }
          }
        : null;
      
      // Execute bulk search
      const results = await this.strategyManager.executeBulkSearch(
        normalizedProspects,
        outreachClient,
        {
          concurrency,
          fastMode,
          matchThreshold,
          includeAlternatives: true,
          progressCallback
        }
      );
      
      // Calculate summary statistics
      const summary = this.calculateBulkSummary(results, Date.now() - startTime);
      
      return {
        results,
        summary
      };
    } catch (error) {
      console.error('Bulk search error:', error);
      throw error;
    }
  }

  /**
   * Search with explicit fallback strategy (for backward compatibility)
   */
  async searchWithFallback(args, outreachClient) {
    const prospect = this.normalizeSearchInput(args);
    
    const result = await this.strategyManager.executeSearch(
      prospect,
      outreachClient,
      {
        useCache: true,
        fastMode: false,
        includeAlternatives: args.includeAlternatives !== false,
        matchThreshold: args.matchThreshold || 0.7,
        parallel: true  // Use parallel execution for fallback searches
      }
    );
    
    return this.formatSearchResult(result);
  }

  /**
   * Fast search mode for performance-critical operations
   */
  async fastSearch(prospect, outreachClient) {
    const normalizedProspect = this.normalizeSearchInput(prospect);
    
    return await this.strategyManager.executeSearch(
      normalizedProspect,
      outreachClient,
      {
        useCache: true,
        fastMode: true,
        includeAlternatives: false,
        matchThreshold: 0.8,
        parallel: true
      }
    );
  }

  /**
   * Simple search for backward compatibility
   */
  async simpleSearch(prospect, outreachClient) {
    const normalizedProspect = this.normalizeSearchInput(prospect);
    
    return await this.strategyManager.executeSearch(
      normalizedProspect,
      outreachClient,
      {
        useCache: true,
        fastMode: false,
        includeAlternatives: true,
        matchThreshold: 0.7,
        parallel: false
      }
    );
  }

  /**
   * Normalize various input formats to standard prospect format
   */
  normalizeSearchInput(input) {
    const normalized = {
      firstName: input.firstName || '',
      lastName: input.lastName || '',
      company: input.company || '',
      accountName: input.accountName || '',
      title: input.title || '',
      email: input.email || ''
    };
    
    // Handle full name input
    if (input.name && !input.firstName && !input.lastName) {
      const nameParts = input.name.trim().split(/\s+/);
      if (nameParts.length >= 2) {
        normalized.firstName = nameParts[0];
        normalized.lastName = nameParts.slice(1).join(' ');
      } else {
        normalized.firstName = input.name;
        normalized.lastName = '';
      }
    }
    
    // Handle nameQuery for fuzzy search
    if (input.nameQuery) {
      const queryParts = input.nameQuery.trim().split(/\s+/);
      if (queryParts.length >= 2) {
        normalized.firstName = queryParts[0];
        normalized.lastName = queryParts.slice(1).join(' ');
      } else {
        // Use the query as both first and last name for broader search
        normalized.firstName = input.nameQuery;
        normalized.lastName = input.nameQuery;
      }
    }
    
    return normalized;
  }

  /**
   * Format search result for MCP response
   */
  formatSearchResult(result) {
    if (result.status === 'found') {
      return {
        status: 'success',
        prospect: result.matchedProspect,
        confidence: result.confidence,
        strategy: result.searchStrategy,
        attempts: result.attempts,
        fromCache: result.fromCache || false
      };
    }
    
    if (result.status === 'multiple_candidates') {
      return {
        status: 'multiple',
        candidates: result.candidates,
        confidence: result.confidence,
        strategy: result.searchStrategy,
        attempts: result.attempts,
        fromCache: result.fromCache || false
      };
    }
    
    return {
      status: 'not_found',
      message: 'No matching prospects found',
      strategy: result.searchStrategy,
      attempts: result.attempts
    };
  }

  /**
   * Calculate summary statistics for bulk search
   */
  calculateBulkSummary(results, executionTime) {
    const summary = {
      totalSearched: results.length,
      found: 0,
      notFound: 0,
      multipleMatches: 0,
      errors: 0,
      averageConfidence: 0,
      executionTimeMs: executionTime,
      averageTimePerSearch: executionTime / results.length,
      strategiesUsed: {}
    };
    
    let totalConfidence = 0;
    
    results.forEach(result => {
      if (result.status === 'found') {
        summary.found++;
        totalConfidence += result.confidence;
      } else if (result.status === 'not_found') {
        summary.notFound++;
      } else if (result.status === 'multiple_candidates') {
        summary.multipleMatches++;
        totalConfidence += result.confidence;
      } else if (result.status === 'error') {
        summary.errors++;
      }
      
      // Track strategy usage
      if (result.searchStrategy) {
        summary.strategiesUsed[result.searchStrategy] = 
          (summary.strategiesUsed[result.searchStrategy] || 0) + 1;
      }
    });
    
    summary.averageConfidence = summary.found > 0 
      ? totalConfidence / (summary.found + summary.multipleMatches)
      : 0;
    
    summary.successRate = summary.found / summary.totalSearched;
    
    return summary;
  }

  /**
   * Update performance metrics
   */
  updateMetrics(result, responseTime) {
    this.performanceMetrics.totalSearches++;
    
    if (result.status === 'found') {
      this.performanceMetrics.successfulSearches++;
    }
    
    // Update average response time
    const currentAvg = this.performanceMetrics.averageResponseTime;
    const totalSearches = this.performanceMetrics.totalSearches;
    this.performanceMetrics.averageResponseTime = 
      (currentAvg * (totalSearches - 1) + responseTime) / totalSearches;
    
    // Track strategy performance
    if (result.searchStrategy) {
      if (!this.performanceMetrics.strategyPerformance[result.searchStrategy]) {
        this.performanceMetrics.strategyPerformance[result.searchStrategy] = {
          uses: 0,
          successes: 0,
          averageTime: 0
        };
      }
      
      const stratMetrics = this.performanceMetrics.strategyPerformance[result.searchStrategy];
      stratMetrics.uses++;
      
      if (result.status === 'found') {
        stratMetrics.successes++;
      }
      
      stratMetrics.averageTime = 
        (stratMetrics.averageTime * (stratMetrics.uses - 1) + responseTime) / stratMetrics.uses;
    }
  }

  /**
   * Get current performance metrics
   */
  getPerformanceMetrics() {
    const strategyMetrics = this.strategyManager.getMetrics();
    
    return {
      ...this.performanceMetrics,
      successRate: this.performanceMetrics.totalSearches > 0
        ? this.performanceMetrics.successfulSearches / this.performanceMetrics.totalSearches
        : 0,
      strategyDetails: strategyMetrics,
      cacheSize: this.strategyManager.cache.size
    };
  }

  /**
   * Reset all metrics
   */
  resetMetrics() {
    this.performanceMetrics = {
      totalSearches: 0,
      successfulSearches: 0,
      averageResponseTime: 0,
      strategyPerformance: {}
    };
    
    this.strategyManager.resetMetrics();
  }

  /**
   * Clear the search cache
   */
  clearCache() {
    this.strategyManager.cache.clear();
  }

  /**
   * Configure strategy priorities
   */
  configureStrategyPriorities(priorities) {
    // Allow dynamic reconfiguration of strategy priorities
    priorities.forEach(({ name, priority }) => {
      const strategy = this.strategyManager.strategies.find(s => s.name === name);
      if (strategy) {
        strategy.priority = priority;
      }
    });
  }
}

// Export singleton instance
const searchIntegration = new SearchIntegration();

module.exports = {
  SearchIntegration,
  searchIntegration
};