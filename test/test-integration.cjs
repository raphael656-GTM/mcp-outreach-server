/**
 * Integration Test Script
 * Tests the new search strategy system integration
 */

const { searchIntegration } = require('../src/search-integration.cjs');

// Mock Outreach client
const mockOutreachClient = {
  get: async (endpoint, options) => {
    console.log(`Mock API call to ${endpoint} with params:`, options?.params);
    
    // Return mock data
    return {
      data: {
        data: [
          {
            id: 1,
            type: 'prospect',
            attributes: {
              firstName: 'John',
              lastName: 'Doe',
              title: 'VP Sales',
              company: 'Acme Corp',
              emails: ['john.doe@acme.com']
            }
          }
        ]
      }
    };
  }
};

async function runIntegrationTests() {
  console.log('=== Running Integration Tests ===\n');
  
  try {
    // Test 1: Basic search
    console.log('Test 1: Basic search_prospects');
    const result1 = await searchIntegration.searchProspects({
      firstName: 'John',
      lastName: 'Doe',
      company: 'Acme Corp'
    }, mockOutreachClient);
    
    console.log('Result:', result1);
    console.log('✓ Basic search completed\n');
    
    // Test 2: Bulk search
    console.log('Test 2: Bulk search');
    const prospects = [
      { firstName: 'John', lastName: 'Doe', company: 'Acme' },
      { firstName: 'Jane', lastName: 'Smith', company: 'Tech Co' }
    ];
    
    const bulkResult = await searchIntegration.bulkSearchProspects({
      prospects,
      concurrency: 2,
      fastMode: true
    }, mockOutreachClient);
    
    console.log('Summary:', bulkResult.summary);
    console.log('✓ Bulk search completed\n');
    
    // Test 3: Search with fallback
    console.log('Test 3: Search with fallback');
    const fallbackResult = await searchIntegration.searchWithFallback({
      firstName: 'Bob',
      lastName: 'Johnson',
      includeAlternatives: true
    }, mockOutreachClient);
    
    console.log('Fallback result:', fallbackResult.status);
    console.log('✓ Fallback search completed\n');
    
    // Test 4: Performance metrics
    console.log('Test 4: Performance metrics');
    const metrics = searchIntegration.getPerformanceMetrics();
    console.log('Metrics:', {
      totalSearches: metrics.totalSearches,
      successRate: metrics.successRate,
      cacheSize: metrics.cacheSize
    });
    console.log('✓ Metrics retrieved\n');
    
    // Test 5: Cache management
    console.log('Test 5: Cache management');
    const cacheSize = searchIntegration.strategyManager.cache.size;
    console.log('Cache size before clear:', cacheSize);
    
    searchIntegration.clearCache();
    console.log('Cache size after clear:', searchIntegration.strategyManager.cache.size);
    console.log('✓ Cache management tested\n');
    
    console.log('=== All Integration Tests Passed ===');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run tests
runIntegrationTests();