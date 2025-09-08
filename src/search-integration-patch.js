/**
 * Integration Patch for Simple Index
 * This shows how to integrate the new search strategy system with simple-index.js
 */

// Add this import at the top of simple-index.js (convert to ES module syntax)
// import { searchIntegration } from './search-integration.cjs';

// Or for CommonJS compatibility in the server:
// const { searchIntegration } = (() => {
//   try {
//     return require('./search-integration.cjs');
//   } catch (e) {
//     console.warn('Search integration not available, using legacy search');
//     return { searchIntegration: null };
//   }
// })();

/**
 * Replace the search_prospects case in executeTool method with:
 */
const searchProspectsReplacement = async function(args, outreachClient) {
  // If new search integration is available, use it
  if (typeof searchIntegration !== 'undefined' && searchIntegration) {
    try {
      const result = await searchIntegration.searchProspects(args, outreachClient);
      
      // Format response based on result status
      if (result.status === 'success' && result.prospect) {
        return this.formatResponse('prospects', [result.prospect]);
      } else if (result.status === 'multiple' && result.candidates) {
        return this.formatResponse('prospects', result.candidates);
      } else {
        return this.formatResponse('prospects', []);
      }
    } catch (error) {
      console.error('Search integration error, falling back to legacy:', error);
      // Fall through to legacy implementation
    }
  }
  
  // Legacy implementation (current code)
  const params_obj = { 'page[size]': args.limit || 25 };
  
  if (args.email) params_obj['filter[emails]'] = args.email;
  if (args.firstName) params_obj['filter[firstName]'] = args.firstName;
  if (args.lastName) params_obj['filter[lastName]'] = args.lastName;
  
  if (args.name) {
    const nameParts = args.name.trim().split(/\s+/);
    if (nameParts.length >= 2) {
      params_obj['filter[firstName]'] = nameParts[0];
      params_obj['filter[lastName]'] = nameParts.slice(1).join(' ');
    } else {
      params_obj['filter[firstName]'] = args.name;
    }
  }
  
  if (args.title) params_obj['filter[title]'] = args.title;
  if (args.company) params_obj['filter[company]'] = args.company;
  if (args.accountName) params_obj['filter[account][name]'] = args.accountName;
  
  const response = await outreachClient.get('/prospects', { params: params_obj });
  return this.formatResponse('prospects', response.data.data);
};

/**
 * Replace the bulk_search_prospects case with:
 */
const bulkSearchProspectsReplacement = async function(args, outreachClient) {
  // If new search integration is available, use it
  if (typeof searchIntegration !== 'undefined' && searchIntegration) {
    try {
      const bulkResult = await searchIntegration.bulkSearchProspects(args, outreachClient);
      
      // Format the results
      const formattedResults = bulkResult.results.map(result => ({
        inputData: result.inputData,
        status: result.status,
        confidence: result.confidence,
        matchedProspect: result.matchedProspect || result.matchedProspects?.[0] || null,
        candidates: result.candidates || [],
        searchStrategy: result.searchStrategy,
        attempts: result.attempts
      }));
      
      return {
        results: formattedResults,
        summary: bulkResult.summary
      };
    } catch (error) {
      console.error('Bulk search integration error, falling back to legacy:', error);
      // Fall through to legacy implementation
    }
  }
  
  // Legacy bulk search implementation
  // ... (existing code)
};

/**
 * Replace the search_prospects_with_fallback case with:
 */
const searchWithFallbackReplacement = async function(args, outreachClient) {
  // If new search integration is available, use it
  if (typeof searchIntegration !== 'undefined' && searchIntegration) {
    try {
      const result = await searchIntegration.searchWithFallback(args, outreachClient);
      return this.formatResponse('prospectSearch', result);
    } catch (error) {
      console.error('Fallback search integration error:', error);
      // Fall through to legacy implementation
    }
  }
  
  // Legacy fallback implementation
  const result = await this.searchProspectWithFallback(args, outreachClient);
  return this.formatResponse('prospectSearch', result);
};

/**
 * Add new tool for search metrics (optional)
 */
const searchMetricsTool = {
  name: 'get_search_metrics',
  description: 'Get performance metrics for the search system',
  inputSchema: {
    type: 'object',
    properties: {}
  }
};

const getSearchMetricsHandler = async function() {
  if (typeof searchIntegration !== 'undefined' && searchIntegration) {
    const metrics = searchIntegration.getPerformanceMetrics();
    return this.formatResponse('metrics', metrics);
  }
  
  return this.formatResponse('metrics', {
    message: 'Search metrics not available in legacy mode'
  });
};

/**
 * Add new tool for cache management (optional)
 */
const cacheManagementTool = {
  name: 'manage_search_cache',
  description: 'Manage the search cache (clear, stats)',
  inputSchema: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['clear', 'stats'],
        description: 'Action to perform on cache'
      }
    },
    required: ['action']
  }
};

const manageCacheHandler = async function(args) {
  if (typeof searchIntegration !== 'undefined' && searchIntegration) {
    if (args.action === 'clear') {
      searchIntegration.clearCache();
      return this.formatResponse('cache', { message: 'Cache cleared successfully' });
    } else if (args.action === 'stats') {
      const metrics = searchIntegration.getPerformanceMetrics();
      return this.formatResponse('cache', { 
        cacheSize: metrics.cacheSize,
        hitRate: metrics.cacheHitRate || 'N/A'
      });
    }
  }
  
  return this.formatResponse('cache', {
    message: 'Cache management not available in legacy mode'
  });
};

module.exports = {
  searchProspectsReplacement,
  bulkSearchProspectsReplacement,
  searchWithFallbackReplacement,
  searchMetricsTool,
  getSearchMetricsHandler,
  cacheManagementTool,
  manageCacheHandler
};