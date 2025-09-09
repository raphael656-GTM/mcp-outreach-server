#!/usr/bin/env node

/**
 * Cache Statistics Viewer
 * Displays current cache performance metrics and statistics
 */

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import CacheManager from '../src/performance/cacheManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load configuration
const configPath = path.join(__dirname, '..', 'config', 'performanceOptimization.json');
let config = {};

try {
  if (fs.existsSync(configPath)) {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  }
} catch (error) {
  console.warn('Failed to load config:', error.message);
}

// Initialize cache manager
const cacheManager = new CacheManager(config.cache || {});

// Display stats
function displayStats() {
  console.clear();
  console.log('='.repeat(60));
  console.log('                  CACHE STATISTICS');
  console.log('='.repeat(60));
  
  const stats = cacheManager.getStats();
  
  console.log('\n📊 Overall Statistics:');
  console.log(`  • Total Requests: ${stats.totalRequests}`);
  console.log(`  • Cache Hits: ${stats.hits}`);
  console.log(`  • Cache Misses: ${stats.misses}`);
  console.log(`  • Hit Rate: ${stats.hitRate}`);
  console.log(`  • Cache Size: ${stats.size} entries`);
  console.log(`  • Memory Usage: ${stats.memoryUsageMB} MB`);
  console.log(`  • Evictions: ${stats.evictions}`);
  console.log(`  • Average TTL: ${stats.averageTTL} seconds`);
  
  if (stats.topKeys && stats.topKeys.length > 0) {
    console.log('\n🔝 Top Accessed Keys:');
    stats.topKeys.forEach((key, index) => {
      const status = key.cached ? '✅ Cached' : '❌ Not cached';
      console.log(`  ${index + 1}. ${key.operation} (${key.count} accesses) - ${status}`);
    });
  }
  
  // Get expiring entries
  const expiring = cacheManager.getExpiringEntries(60000); // Next minute
  if (expiring.length > 0) {
    console.log('\n⏰ Expiring Soon:');
    expiring.slice(0, 5).forEach(entry => {
      console.log(`  • ${entry.key.split(':')[0]} - expires in ${entry.expiresIn}s (${entry.accessCount} accesses)`);
    });
  }
  
  console.log('\n' + '='.repeat(60));
}

// Command line options
const args = process.argv.slice(2);
const continuous = args.includes('--watch') || args.includes('-w');
const exportData = args.includes('--export') || args.includes('-e');

if (exportData) {
  // Export cache data
  const exportedData = cacheManager.exportCache();
  const exportPath = path.join(__dirname, '..', 'cache-export.json');
  fs.writeFileSync(exportPath, JSON.stringify(exportedData, null, 2));
  console.log(`✅ Cache data exported to ${exportPath}`);
  console.log(`   Exported ${exportedData.length} entries`);
} else if (continuous) {
  // Continuous monitoring
  console.log('Starting continuous cache monitoring... (Press Ctrl+C to exit)');
  displayStats();
  setInterval(displayStats, 5000); // Update every 5 seconds
} else {
  // One-time display
  displayStats();
}

// Cleanup on exit
process.on('SIGINT', () => {
  console.log('\n\nStopping cache statistics viewer...');
  cacheManager.stopCleanup();
  process.exit(0);
});