#!/usr/bin/env node

/**
 * Cache Population Script
 * Warms the cache with common queries and frequently accessed data
 */

import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import axios from 'axios';
import CacheManager from '../src/performance/cacheManager.js';
import CacheWarmer from '../src/performance/cacheWarmer.js';
import CacheStrategies from '../src/performance/cacheStrategies.js';

dotenv.config();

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

// Initialize components
const cacheManager = new CacheManager(config.cache || {});
const strategies = new CacheStrategies();

// Create Outreach client
function createOutreachClient(accessToken) {
  return axios.create({
    baseURL: process.env.OUTREACH_API_BASE_URL || 'https://api.outreach.io/api/v2',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/vnd.api+json',
      'Accept': 'application/vnd.api+json'
    },
    timeout: 30000
  });
}

// Get access token
async function getAccessToken() {
  const refreshToken = process.env.OUTREACH_REFRESH_TOKEN;
  const clientId = process.env.OUTREACH_CLIENT_ID;
  const clientSecret = process.env.OUTREACH_CLIENT_SECRET;
  
  if (!refreshToken || !clientId || !clientSecret) {
    throw new Error('Missing OAuth credentials in environment variables');
  }
  
  try {
    const response = await axios.post('https://api.outreach.io/oauth/token', {
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token'
    });
    
    return response.data.access_token;
  } catch (error) {
    throw new Error(`OAuth authentication failed: ${error.message}`);
  }
}

// Main warming function
async function populateCache() {
  console.log('🚀 Starting cache population...\n');
  
  try {
    // Get OAuth token and create client
    console.log('📡 Authenticating with Outreach...');
    const accessToken = await getAccessToken();
    const outreachClient = createOutreachClient(accessToken);
    console.log('✅ Authentication successful\n');
    
    // Initialize cache warmer
    const cacheWarmer = new CacheWarmer(cacheManager, outreachClient, config.warming || {});
    
    // Parse command line arguments
    const args = process.argv.slice(2);
    const priorities = [];
    const customQueries = [];
    
    // Parse priority levels
    if (args.includes('--high') || args.includes('-h')) priorities.push('high');
    if (args.includes('--medium') || args.includes('-m')) priorities.push('medium');
    if (args.includes('--low') || args.includes('-l')) priorities.push('low');
    if (args.includes('--all') || args.includes('-a')) {
      priorities.push('high', 'medium', 'low');
    }
    
    // Default to high and medium if no priorities specified
    if (priorities.length === 0) {
      priorities.push('high', 'medium');
    }
    
    // Parse custom searches
    const customIndex = args.findIndex(arg => arg === '--custom' || arg === '-c');
    if (customIndex !== -1 && args[customIndex + 1]) {
      try {
        const customData = JSON.parse(args[customIndex + 1]);
        customQueries.push(...customData);
      } catch (error) {
        console.warn('⚠️  Failed to parse custom queries:', error.message);
      }
    }
    
    console.log(`📋 Warming priorities: ${priorities.join(', ')}`);
    if (customQueries.length > 0) {
      console.log(`📋 Custom queries: ${customQueries.length}`);
    }
    console.log();
    
    // Warm the cache
    console.log('🔥 Warming cache...');
    const result = await cacheWarmer.warmCache({
      priorities,
      customQueries
    });
    
    // Display results
    console.log('\n✨ Cache Population Complete!\n');
    console.log('📊 Results:');
    console.log(`  • Warmed: ${result.warmed.length} entries`);
    console.log(`  • Skipped: ${result.skipped.length} entries (already cached)`);
    console.log(`  • Failed: ${result.failed.length} entries`);
    
    if (result.warmed.length > 0) {
      console.log('\n✅ Successfully warmed:');
      result.warmed.slice(0, 10).forEach(op => {
        console.log(`  • ${op}`);
      });
      if (result.warmed.length > 10) {
        console.log(`  ... and ${result.warmed.length - 10} more`);
      }
    }
    
    if (result.failed.length > 0) {
      console.log('\n❌ Failed to warm:');
      result.failed.slice(0, 5).forEach(({ operation, error }) => {
        console.log(`  • ${operation}: ${error}`);
      });
    }
    
    // Show cache stats
    const stats = cacheManager.getStats();
    console.log('\n📈 Cache Statistics:');
    console.log(`  • Total Size: ${stats.size} entries`);
    console.log(`  • Memory Usage: ${stats.memoryUsageMB} MB`);
    console.log(`  • Hit Rate: ${stats.hitRate}`);
    
    // Import data if specified
    const importIndex = args.findIndex(arg => arg === '--import' || arg === '-i');
    if (importIndex !== -1) {
      const importPath = args[importIndex + 1] || path.join(__dirname, '..', 'cache-export.json');
      
      if (fs.existsSync(importPath)) {
        console.log(`\n📥 Importing cache from ${importPath}...`);
        const importData = JSON.parse(fs.readFileSync(importPath, 'utf8'));
        const imported = cacheManager.importCache(importData);
        console.log(`✅ Imported ${imported} cache entries`);
      } else {
        console.warn(`⚠️  Import file not found: ${importPath}`);
      }
    }
    
    // Start continuous warming if specified
    if (args.includes('--continuous') || args.includes('-C')) {
      console.log('\n🔄 Starting continuous cache warming...');
      await cacheWarmer.start();
      console.log('Cache warmer is running in the background (Press Ctrl+C to stop)');
      
      // Keep process alive
      process.stdin.resume();
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Show help
function showHelp() {
  console.log(`
Cache Population Tool
=====================

Usage: node cache-populate.js [options]

Options:
  -h, --high        Warm high priority operations
  -m, --medium      Warm medium priority operations
  -l, --low         Warm low priority operations
  -a, --all         Warm all priority levels
  -c, --custom      Custom queries (JSON array)
  -i, --import      Import cache from file
  -C, --continuous  Keep warming cache continuously
  --help            Show this help message

Examples:
  # Warm high and medium priority operations (default)
  node cache-populate.js

  # Warm all operations
  node cache-populate.js --all

  # Warm with custom searches
  node cache-populate.js --custom '[{"operation":"search_prospects","args":{"company":"Microsoft"}}]'

  # Import previous cache and warm
  node cache-populate.js --import cache-export.json --high

  # Continuous warming
  node cache-populate.js --all --continuous
`);
}

// Main execution
if (process.argv.includes('--help')) {
  showHelp();
} else {
  populateCache().catch(console.error);
}

// Cleanup on exit
process.on('SIGINT', () => {
  console.log('\n\nStopping cache population...');
  cacheManager.stopCleanup();
  process.exit(0);
});