/**
 * Performance Test Suite
 * Demonstrates the performance improvements of the new search system
 */

const { SearchStrategyManager } = require('../src/search-strategies.cjs');

// Mock client with delay simulation
class PerformanceMockClient {
  constructor(delay = 50) {
    this.delay = delay;
    this.callCount = 0;
  }
  
  async get(endpoint, options) {
    this.callCount++;
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, this.delay));
    
    return {
      data: {
        data: [
          {
            id: this.callCount,
            type: 'prospect',
            attributes: {
              firstName: 'Test',
              lastName: 'User' + this.callCount,
              company: 'Company',
              emails: [`test${this.callCount}@example.com`]
            }
          }
        ]
      }
    };
  }
}

async function testPerformance() {
  console.log('=== Performance Test Suite ===\n');
  
  const manager = new SearchStrategyManager();
  const client = new PerformanceMockClient(20); // 20ms simulated latency
  
  // Generate test data
  const testProspects = [];
  for (let i = 0; i < 50; i++) {
    testProspects.push({
      firstName: `First${i}`,
      lastName: `Last${i}`,
      company: `Company${i % 5}`,
      email: `user${i}@example.com`
    });
  }
  
  // Test 1: Sequential vs Parallel execution
  console.log('Test 1: Sequential vs Parallel Execution');
  console.log('Testing with 10 prospects...\n');
  
  const testSet = testProspects.slice(0, 10);
  
  // Sequential
  const seqStart = Date.now();
  for (const prospect of testSet) {
    await manager.executeSearch(prospect, client, { 
      parallel: false,
      useCache: false 
    });
  }
  const seqTime = Date.now() - seqStart;
  console.log(`Sequential: ${seqTime}ms (${client.callCount} API calls)`);
  
  // Reset
  client.callCount = 0;
  
  // Parallel
  const parStart = Date.now();
  const parPromises = testSet.map(p => 
    manager.executeSearch(p, client, { 
      parallel: true,
      useCache: false 
    })
  );
  await Promise.all(parPromises);
  const parTime = Date.now() - parStart;
  console.log(`Parallel:   ${parTime}ms (${client.callCount} API calls)`);
  console.log(`Speed improvement: ${Math.round((seqTime - parTime) / seqTime * 100)}%\n`);
  
  // Test 2: Cache effectiveness
  console.log('Test 2: Cache Effectiveness');
  console.log('Testing with 20 prospects (10 unique, 10 duplicates)...\n');
  
  const cacheTestSet = [
    ...testProspects.slice(0, 10),
    ...testProspects.slice(0, 10) // Duplicates
  ];
  
  // Clear cache
  manager.cache.clear();
  client.callCount = 0;
  
  // First run - no cache
  const noCacheStart = Date.now();
  for (const prospect of cacheTestSet) {
    await manager.executeSearch(prospect, client, { 
      useCache: true,
      parallel: false 
    });
  }
  const noCacheTime = Date.now() - noCacheStart;
  const noCacheCalls = client.callCount;
  
  console.log(`Without cache: ${noCacheTime}ms (${noCacheCalls} API calls)`);
  
  // Second run - with cache (only duplicates)
  client.callCount = 0;
  const withCacheStart = Date.now();
  for (const prospect of cacheTestSet.slice(10)) {
    await manager.executeSearch(prospect, client, { 
      useCache: true,
      parallel: false 
    });
  }
  const withCacheTime = Date.now() - withCacheStart;
  
  console.log(`With cache:    ${withCacheTime}ms (${client.callCount} API calls)`);
  console.log(`Cache hit rate: ${Math.round((1 - client.callCount / 10) * 100)}%`);
  console.log(`Time saved: ${Math.round((noCacheTime/2 - withCacheTime) / (noCacheTime/2) * 100)}%\n`);
  
  // Test 3: Fast mode vs Full mode
  console.log('Test 3: Fast Mode vs Full Mode');
  console.log('Testing with 30 prospects...\n');
  
  const fastTestSet = testProspects.slice(0, 30);
  
  // Full mode
  manager.cache.clear();
  client.callCount = 0;
  const fullStart = Date.now();
  const fullResults = await manager.executeBulkSearch(fastTestSet, client, {
    concurrency: 5,
    fastMode: false
  });
  const fullTime = Date.now() - fullStart;
  const fullCalls = client.callCount;
  
  // Fast mode
  manager.cache.clear();
  client.callCount = 0;
  const fastStart = Date.now();
  const fastResults = await manager.executeBulkSearch(fastTestSet, client, {
    concurrency: 5,
    fastMode: true
  });
  const fastTime = Date.now() - fastStart;
  const fastCalls = client.callCount;
  
  console.log(`Full mode: ${fullTime}ms (${fullCalls} API calls)`);
  console.log(`Fast mode: ${fastTime}ms (${fastCalls} API calls)`);
  console.log(`Speed improvement: ${Math.round((fullTime - fastTime) / fullTime * 100)}%`);
  console.log(`API call reduction: ${Math.round((fullCalls - fastCalls) / fullCalls * 100)}%\n`);
  
  // Test 4: Strategy effectiveness
  console.log('Test 4: Strategy Effectiveness');
  const metrics = manager.getMetrics();
  console.log('\nStrategy Performance:');
  metrics
    .filter(m => m.executionCount > 0)
    .sort((a, b) => b.successRate - a.successRate)
    .forEach(m => {
      console.log(`  ${m.name.padEnd(20)} Success: ${(m.successRate * 100).toFixed(1)}% (${m.executionCount} executions)`);
    });
  
  console.log('\n=== Performance Test Complete ===');
  
  // Summary
  console.log('\n📊 Performance Summary:');
  console.log(`  • Parallel execution: Up to ${Math.round((seqTime - parTime) / seqTime * 100)}% faster`);
  console.log(`  • Cache effectiveness: ${Math.round((1 - client.callCount / 10) * 100)}% hit rate`);
  console.log(`  • Fast mode: ${Math.round((fullTime - fastTime) / fullTime * 100)}% faster with ${Math.round((fullCalls - fastCalls) / fullCalls * 100)}% fewer API calls`);
  console.log(`  • Most effective strategy: ${metrics.filter(m => m.executionCount > 0).sort((a, b) => b.successRate - a.successRate)[0]?.name || 'N/A'}`);
}

// Run tests
testPerformance().catch(console.error);