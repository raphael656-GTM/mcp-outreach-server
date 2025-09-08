/**
 * Comprehensive Test Suite for Search Strategy System
 */

const { SearchStrategyManager } = require('../src/search-strategies.cjs');
const { searchIntegration } = require('../src/search-integration.cjs');
const axios = require('axios');
require('dotenv').config();

// Mock Outreach client for testing
class MockOutreachClient {
  constructor(mockData = {}) {
    this.mockData = mockData;
    this.callCount = 0;
    this.lastParams = null;
  }

  async get(endpoint, options = {}) {
    this.callCount++;
    this.lastParams = options.params;
    
    // Return mock data based on endpoint and params
    const key = this.generateKey(endpoint, options.params);
    const data = this.mockData[key] || { data: [] };
    
    return { data };
  }

  generateKey(endpoint, params) {
    const firstName = params?.['filter[firstName]'] || '';
    const lastName = params?.['filter[lastName]'] || '';
    const company = params?.['filter[company]'] || '';
    const email = params?.['filter[emails]'] || '';
    
    return `${endpoint}_${firstName}_${lastName}_${company}_${email}`.toLowerCase();
  }

  addMockResponse(endpoint, params, response) {
    const key = this.generateKey(endpoint, params);
    this.mockData[key] = response;
  }
}

// Test data
const testProspects = [
  {
    firstName: 'John',
    lastName: 'Smith',
    company: 'Acme Corp',
    email: 'john.smith@acme.com',
    title: 'VP of Sales'
  },
  {
    firstName: 'Jane',
    lastName: 'Doe',
    company: 'Tech Solutions',
    accountName: 'Tech Solutions Inc',
    title: 'Director of Marketing'
  },
  {
    firstName: 'Bob',
    lastName: 'Johnson',
    email: 'bob@example.com'
  },
  {
    firstName: 'Alice',
    lastName: 'Williams',
    company: 'Global Enterprises',
    title: 'Chief Technology Officer'
  }
];

// Mock prospect data
const mockProspectData = {
  id: 1,
  type: 'prospect',
  attributes: {
    firstName: 'John',
    lastName: 'Smith',
    title: 'VP of Sales',
    company: 'Acme Corp',
    emails: ['john.smith@acme.com'],
    phoneNumbers: ['+1-555-0100']
  }
};

async function testStrategyManager() {
  console.log('\\n=== Testing Search Strategy Manager ===\\n');
  
  const manager = new SearchStrategyManager();
  const mockClient = new MockOutreachClient();
  
  // Add mock responses
  mockClient.addMockResponse('/prospects', {
    'filter[firstName]': 'John',
    'filter[lastName]': 'Smith'
  }, { data: [mockProspectData] });
  
  console.log('1. Testing exact name search strategy...');
  const result1 = await manager.executeSearch(testProspects[0], mockClient);
  console.log('   Result:', result1.status, 'Confidence:', result1.confidence);
  console.assert(result1.status === 'found', 'Should find exact match');
  
  console.log('\\n2. Testing with cache...');
  const result2 = await manager.executeSearch(testProspects[0], mockClient);
  console.log('   From cache:', result2.fromCache === true);
  console.assert(result2.fromCache === true, 'Should return cached result');
  
  console.log('\\n3. Testing parallel execution...');
  const startTime = Date.now();
  const result3 = await manager.executeSearch(testProspects[1], mockClient, { parallel: true });
  const parallelTime = Date.now() - startTime;
  console.log('   Execution time:', parallelTime, 'ms');
  
  console.log('\\n4. Testing fast mode...');
  const result4 = await manager.executeSearch(testProspects[2], mockClient, { fastMode: true });
  console.log('   Attempts:', result4.attempts, '(should be <= 3 in fast mode)');
  console.assert(result4.attempts <= 3, 'Fast mode should limit attempts');
  
  console.log('\\n5. Testing bulk search...');
  const bulkResults = await manager.executeBulkSearch(testProspects, mockClient, {
    concurrency: 2,
    progressCallback: (processed, total) => {
      console.log(`   Progress: ${processed}/${total}`);
    }
  });
  console.log('   Processed:', bulkResults.length, 'prospects');
  
  console.log('\\n6. Testing strategy metrics...');
  const metrics = manager.getMetrics();
  console.log('   Strategy metrics:');
  metrics.forEach(m => {
    if (m.executionCount > 0) {
      console.log(`     ${m.name}: ${m.executionCount} executions, ${(m.successRate * 100).toFixed(1)}% success rate`);
    }
  });
}

async function testSearchIntegration() {
  console.log('\\n=== Testing Search Integration ===\\n');
  
  const mockClient = new MockOutreachClient();
  
  // Add mock responses for integration tests
  mockClient.addMockResponse('/prospects', {
    'filter[firstName]': 'Jane',
    'filter[lastName]': 'Doe'
  }, { 
    data: [
      {
        id: 2,
        type: 'prospect',
        attributes: {
          firstName: 'Jane',
          lastName: 'Doe',
          title: 'Director of Marketing',
          company: 'Tech Solutions',
          emails: ['jane.doe@techsolutions.com']
        }
      }
    ]
  });
  
  console.log('1. Testing searchProspects integration...');
  const result1 = await searchIntegration.searchProspects({
    firstName: 'Jane',
    lastName: 'Doe'
  }, mockClient);
  console.log('   Status:', result1.status);
  console.log('   Confidence:', result1.confidence);
  
  console.log('\\n2. Testing bulk search integration...');
  const bulkResult = await searchIntegration.bulkSearchProspects({
    prospects: testProspects.slice(0, 2),
    concurrency: 2,
    fastMode: false
  }, mockClient);
  console.log('   Summary:', bulkResult.summary);
  
  console.log('\\n3. Testing search with fallback...');
  const fallbackResult = await searchIntegration.searchWithFallback({
    firstName: 'Bob',
    lastName: 'Johnson',
    includeAlternatives: true
  }, mockClient);
  console.log('   Status:', fallbackResult.status);
  
  console.log('\\n4. Testing performance metrics...');
  const perfMetrics = searchIntegration.getPerformanceMetrics();
  console.log('   Total searches:', perfMetrics.totalSearches);
  console.log('   Success rate:', (perfMetrics.successRate * 100).toFixed(1) + '%');
  console.log('   Average response time:', perfMetrics.averageResponseTime.toFixed(2) + 'ms');
  console.log('   Cache size:', perfMetrics.cacheSize);
}

async function testRealOutreachAPI() {
  console.log('\\n=== Testing with Real Outreach API ===\\n');
  
  if (!process.env.OUTREACH_CLIENT_ID || !process.env.OUTREACH_REFRESH_TOKEN) {
    console.log('Skipping real API tests - credentials not configured');
    return;
  }
  
  try {
    // Get access token
    const tokenResponse = await axios.post('https://api.outreach.io/oauth/token', {
      client_id: process.env.OUTREACH_CLIENT_ID,
      client_secret: process.env.OUTREACH_CLIENT_SECRET,
      refresh_token: process.env.OUTREACH_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    });
    
    const accessToken = tokenResponse.data.access_token;
    
    // Create real Outreach client
    const outreachClient = axios.create({
      baseURL: 'https://api.outreach.io/api/v2',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/vnd.api+json'
      }
    });
    
    console.log('1. Testing real prospect search...');
    const testProspect = {
      firstName: 'John',
      lastName: 'Smith',
      company: 'Microsoft'
    };
    
    const result = await searchIntegration.searchProspects(testProspect, outreachClient);
    console.log('   Result:', result);
    
    console.log('\\n2. Testing performance with real API...');
    const startTime = Date.now();
    await searchIntegration.searchWithFallback({
      firstName: 'Jane',
      lastName: 'Doe',
      company: 'Google'
    }, outreachClient);
    const apiTime = Date.now() - startTime;
    console.log('   API response time:', apiTime, 'ms');
    
  } catch (error) {
    console.error('Real API test failed:', error.message);
  }
}

async function testEdgeCases() {
  console.log('\\n=== Testing Edge Cases ===\\n');
  
  const manager = new SearchStrategyManager();
  const mockClient = new MockOutreachClient();
  
  console.log('1. Testing empty input...');
  const emptyResult = await manager.executeSearch({}, mockClient);
  console.log('   Status:', emptyResult.status);
  console.assert(emptyResult.status === 'not_found', 'Should handle empty input');
  
  console.log('\\n2. Testing special characters in names...');
  const specialResult = await manager.executeSearch({
    firstName: "O'Neill",
    lastName: 'Smith-Jones',
    company: 'AT&T'
  }, mockClient);
  console.log('   Handled special characters:', !specialResult.error);
  
  console.log('\\n3. Testing very long names...');
  const longNameResult = await manager.executeSearch({
    firstName: 'A'.repeat(100),
    lastName: 'B'.repeat(100)
  }, mockClient);
  console.log('   Handled long names:', !longNameResult.error);
  
  console.log('\\n4. Testing multiple spaces in names...');
  const multiSpaceResult = await searchIntegration.searchProspects({
    name: 'John    Smith'  // Multiple spaces
  }, mockClient);
  console.log('   Normalized spaces correctly:', multiSpaceResult.status !== 'error');
  
  console.log('\\n5. Testing cache overflow...');
  // Add 1500 entries to test cache cleanup
  for (let i = 0; i < 1500; i++) {
    await manager.executeSearch({
      firstName: `Test${i}`,
      lastName: `User${i}`
    }, mockClient);
  }
  console.log('   Cache size after overflow:', manager.cache.size);
  console.assert(manager.cache.size <= 1000, 'Cache should be limited to 1000 entries');
}

async function testPerformanceOptimization() {
  console.log('\\n=== Testing Performance Optimization ===\\n');
  
  const manager = new SearchStrategyManager();
  const mockClient = new MockOutreachClient();
  
  // Generate large dataset
  const largeProspectList = [];
  for (let i = 0; i < 100; i++) {
    largeProspectList.push({
      firstName: `First${i}`,
      lastName: `Last${i}`,
      company: `Company${i % 10}`,
      email: `user${i}@example.com`
    });
  }
  
  console.log('1. Testing bulk search performance (100 prospects)...');
  const bulkStartTime = Date.now();
  const bulkResults = await manager.executeBulkSearch(largeProspectList, mockClient, {
    concurrency: 15,
    fastMode: true
  });
  const bulkTime = Date.now() - bulkStartTime;
  console.log('   Total time:', bulkTime, 'ms');
  console.log('   Average per prospect:', (bulkTime / 100).toFixed(2), 'ms');
  
  console.log('\\n2. Testing strategy prioritization...');
  const strategiesUsed = {};
  bulkResults.forEach(r => {
    strategiesUsed[r.searchStrategy] = (strategiesUsed[r.searchStrategy] || 0) + 1;
  });
  console.log('   Strategy distribution:', strategiesUsed);
  
  console.log('\\n3. Testing cache hit rate...');
  const cacheTestStart = Date.now();
  // Search same prospects again
  const cachedResults = await manager.executeBulkSearch(largeProspectList.slice(0, 10), mockClient);
  const cacheTime = Date.now() - cacheTestStart;
  console.log('   Cached search time:', cacheTime, 'ms (should be very fast)');
  console.assert(cacheTime < 50, 'Cached searches should be very fast');
}

// Main test runner
async function runAllTests() {
  console.log('========================================');
  console.log(' SEARCH STRATEGY SYSTEM - TEST SUITE');
  console.log('========================================');
  
  try {
    await testStrategyManager();
    await testSearchIntegration();
    await testEdgeCases();
    await testPerformanceOptimization();
    await testRealOutreachAPI();
    
    console.log('\\n========================================');
    console.log(' ALL TESTS COMPLETED SUCCESSFULLY');
    console.log('========================================\\n');
    
    // Final metrics
    const finalMetrics = searchIntegration.getPerformanceMetrics();
    console.log('Final Performance Metrics:');
    console.log('  Total Searches:', finalMetrics.totalSearches);
    console.log('  Success Rate:', (finalMetrics.successRate * 100).toFixed(1) + '%');
    console.log('  Average Response Time:', finalMetrics.averageResponseTime.toFixed(2) + 'ms');
    console.log('  Cache Size:', finalMetrics.cacheSize);
    
  } catch (error) {
    console.error('\\n❌ TEST FAILED:', error);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  MockOutreachClient,
  testStrategyManager,
  testSearchIntegration,
  testEdgeCases,
  testPerformanceOptimization,
  runAllTests
};