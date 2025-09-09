#!/usr/bin/env node

/**
 * Cache Clearing Utility
 * Clears cache entries based on patterns or completely
 */

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import readline from 'readline';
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

// Create readline interface for interactive mode
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Clear cache function
async function clearCache(pattern = null, force = false) {
  // Get current stats before clearing
  const statsBefore = cacheManager.getStats();
  
  if (!force && statsBefore.size > 0) {
    console.log(`\n⚠️  Warning: This will clear ${pattern ? 'matching' : 'all'} cache entries`);
    console.log(`   Current cache: ${statsBefore.size} entries, ${statsBefore.memoryUsageMB} MB`);
    
    const answer = await new Promise(resolve => {
      rl.question('\n   Are you sure you want to proceed? (y/N): ', resolve);
    });
    
    if (answer.toLowerCase() !== 'y') {
      console.log('❌ Operation cancelled');
      return false;
    }
  }
  
  // Clear the cache
  const cleared = pattern 
    ? cacheManager.invalidate(pattern)
    : cacheManager.clear();
  
  // Get stats after clearing
  const statsAfter = cacheManager.getStats();
  
  console.log('\n✅ Cache cleared successfully!');
  console.log(`   • Cleared: ${cleared} entries`);
  console.log(`   • Pattern: ${pattern || 'all'}`);
  console.log(`   • Remaining: ${statsAfter.size} entries`);
  console.log(`   • Memory freed: ${(parseFloat(statsBefore.memoryUsageMB) - parseFloat(statsAfter.memoryUsageMB)).toFixed(2)} MB`);
  
  return true;
}

// Interactive mode
async function interactiveMode() {
  console.log('='.repeat(60));
  console.log('                CACHE CLEARING UTILITY');
  console.log('='.repeat(60));
  
  const stats = cacheManager.getStats();
  console.log('\n📊 Current Cache Status:');
  console.log(`  • Entries: ${stats.size}`);
  console.log(`  • Memory: ${stats.memoryUsageMB} MB`);
  console.log(`  • Hit Rate: ${stats.hitRate}`);
  
  if (stats.topKeys && stats.topKeys.length > 0) {
    console.log('\n🔝 Top Operations in Cache:');
    const operations = new Set();
    stats.topKeys.forEach(key => operations.add(key.operation));
    Array.from(operations).slice(0, 5).forEach((op, index) => {
      console.log(`  ${index + 1}. ${op}`);
    });
  }
  
  console.log('\n📋 Options:');
  console.log('  1. Clear all cache');
  console.log('  2. Clear by operation pattern');
  console.log('  3. Clear expired entries only');
  console.log('  4. Export before clearing');
  console.log('  5. View detailed stats');
  console.log('  6. Exit');
  
  const choice = await new Promise(resolve => {
    rl.question('\nSelect an option (1-6): ', resolve);
  });
  
  switch (choice) {
    case '1':
      await clearCache(null, false);
      break;
      
    case '2':
      const pattern = await new Promise(resolve => {
        rl.question('Enter pattern to match (e.g., "search_prospects"): ', resolve);
      });
      if (pattern) {
        await clearCache(pattern, false);
      }
      break;
      
    case '3':
      // Force cleanup of expired entries
      const beforeSize = stats.size;
      cacheManager.clearOldMetrics(0); // Clear all expired
      const afterSize = cacheManager.getStats().size;
      console.log(`\n✅ Cleared ${beforeSize - afterSize} expired entries`);
      break;
      
    case '4':
      // Export before clearing
      const exportPath = path.join(__dirname, '..', `cache-backup-${Date.now()}.json`);
      const exportedData = cacheManager.exportCache();
      fs.writeFileSync(exportPath, JSON.stringify(exportedData, null, 2));
      console.log(`\n✅ Cache exported to ${exportPath}`);
      console.log(`   Exported ${exportedData.length} entries`);
      
      const proceed = await new Promise(resolve => {
        rl.question('\nProceed with clearing? (y/N): ', resolve);
      });
      
      if (proceed.toLowerCase() === 'y') {
        await clearCache(null, true);
      }
      break;
      
    case '5':
      // Show detailed stats
      console.log('\n' + '='.repeat(60));
      console.log('              DETAILED CACHE STATISTICS');
      console.log('='.repeat(60));
      
      const detailedStats = cacheManager.getStats();
      console.log('\n📊 Overall Metrics:');
      console.log(`  • Total Requests: ${detailedStats.totalRequests}`);
      console.log(`  • Cache Hits: ${detailedStats.hits}`);
      console.log(`  • Cache Misses: ${detailedStats.misses}`);
      console.log(`  • Hit Rate: ${detailedStats.hitRate}`);
      console.log(`  • Evictions: ${detailedStats.evictions}`);
      
      if (detailedStats.topKeys && detailedStats.topKeys.length > 0) {
        console.log('\n🔑 Top Keys:');
        detailedStats.topKeys.forEach((key, index) => {
          console.log(`  ${index + 1}. ${key.key.substring(0, 50)}...`);
          console.log(`     Accesses: ${key.count}, Cached: ${key.cached ? 'Yes' : 'No'}`);
        });
      }
      
      const expiring = cacheManager.getExpiringEntries(300000); // Next 5 minutes
      if (expiring.length > 0) {
        console.log('\n⏰ Expiring Soon:');
        expiring.slice(0, 5).forEach(entry => {
          console.log(`  • ${entry.key.split(':')[0]} - ${entry.expiresIn}s`);
        });
      }
      
      await new Promise(resolve => {
        rl.question('\nPress Enter to continue...', resolve);
      });
      
      return interactiveMode(); // Go back to menu
      
    case '6':
      console.log('👋 Goodbye!');
      break;
      
    default:
      console.log('❌ Invalid option');
      return interactiveMode();
  }
  
  rl.close();
}

// Command line mode
async function commandLineMode() {
  const args = process.argv.slice(2);
  
  if (args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }
  
  const pattern = args.find(arg => !arg.startsWith('-'));
  const force = args.includes('--force') || args.includes('-f');
  const exportFirst = args.includes('--export') || args.includes('-e');
  
  if (exportFirst) {
    const exportPath = path.join(__dirname, '..', `cache-backup-${Date.now()}.json`);
    const exportedData = cacheManager.exportCache();
    fs.writeFileSync(exportPath, JSON.stringify(exportedData, null, 2));
    console.log(`✅ Cache exported to ${exportPath}`);
  }
  
  await clearCache(pattern, force);
  rl.close();
}

function showHelp() {
  console.log(`
Cache Clearing Utility
======================

Usage: node cache-clear.js [pattern] [options]

Arguments:
  pattern           Pattern to match cache keys (optional)

Options:
  -f, --force       Skip confirmation prompt
  -e, --export      Export cache before clearing
  -i, --interactive Interactive mode (default if no args)
  -h, --help        Show this help message

Examples:
  # Interactive mode
  node cache-clear.js

  # Clear all cache (with confirmation)
  node cache-clear.js

  # Clear all cache (no confirmation)
  node cache-clear.js --force

  # Clear specific pattern
  node cache-clear.js search_prospects

  # Export then clear
  node cache-clear.js --export --force

  # Clear pattern with force
  node cache-clear.js bulk_search --force
`);
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes('--interactive') || args.includes('-i')) {
    await interactiveMode();
  } else {
    await commandLineMode();
  }
  
  cacheManager.stopCleanup();
  process.exit(0);
}

main().catch(error => {
  console.error('❌ Error:', error.message);
  rl.close();
  process.exit(1);
});