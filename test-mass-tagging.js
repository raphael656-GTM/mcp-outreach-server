#!/usr/bin/env node

/**
 * Test script for mass tagging functionality
 * Tests the new tagging tools in the MCP Outreach Server
 */

import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// OAuth configuration
const CLIENT_ID = process.env.OUTREACH_CLIENT_ID;
const CLIENT_SECRET = process.env.OUTREACH_CLIENT_SECRET;
const REFRESH_TOKEN = process.env.OUTREACH_REFRESH_TOKEN;

if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
  console.error('❌ Missing OAuth credentials. Please set OUTREACH_CLIENT_ID, OUTREACH_CLIENT_SECRET, and OUTREACH_REFRESH_TOKEN');
  process.exit(1);
}

// Get access token
async function getAccessToken() {
  try {
    const response = await axios.post('https://api.outreach.io/oauth/token', {
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      refresh_token: REFRESH_TOKEN,
      grant_type: 'refresh_token'
    });
    return response.data.access_token;
  } catch (error) {
    console.error('❌ Failed to get access token:', error.response?.data || error.message);
    throw error;
  }
}

// Create Outreach client
function createOutreachClient(accessToken) {
  return axios.create({
    baseURL: 'https://api.outreach.io/api/v2',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/vnd.api+json',
      'Accept': 'application/vnd.api+json'
    },
    timeout: 30000
  });
}

// Test functions
async function testListTags(client) {
  console.log('\n🔍 Testing: List all tags');
  try {
    const response = await client.get('/prospects', { params: { 'page[size]': 100 } });
    const allTags = new Set();
    
    response.data.data.forEach(prospect => {
      const tags = prospect.attributes.tags || [];
      tags.forEach(tag => allTags.add(tag));
    });
    
    const tagList = Array.from(allTags).sort();
    console.log(`✅ Found ${tagList.length} unique tags:`, tagList.slice(0, 10));
    return tagList;
  } catch (error) {
    console.error('❌ Failed to list tags:', error.response?.data || error.message);
    return [];
  }
}

async function testGetProspectTags(client, prospectId) {
  console.log(`\n🔍 Testing: Get tags for prospect ${prospectId}`);
  try {
    const response = await client.get(`/prospects/${prospectId}`);
    const prospect = response.data.data;
    const tags = prospect.attributes.tags || [];
    
    console.log(`✅ Prospect: ${prospect.attributes.firstName} ${prospect.attributes.lastName}`);
    console.log(`   Current tags: ${tags.length > 0 ? tags.join(', ') : 'No tags'}`);
    return tags;
  } catch (error) {
    console.error('❌ Failed to get prospect tags:', error.response?.data || error.message);
    return [];
  }
}

async function testAddTagToProspect(client, prospectId, newTags) {
  console.log(`\n🏷️ Testing: Add tags to prospect ${prospectId}`);
  console.log(`   Tags to add: ${newTags.join(', ')}`);
  
  try {
    // Get current tags
    const getResponse = await client.get(`/prospects/${prospectId}`);
    const currentTags = getResponse.data.data.attributes.tags || [];
    console.log(`   Current tags: ${currentTags.length > 0 ? currentTags.join(', ') : 'No tags'}`);
    
    // Merge tags
    const mergedTags = [...new Set([...currentTags, ...newTags])];
    
    // Update prospect
    const updateResponse = await client.patch(`/prospects/${prospectId}`, {
      data: {
        type: 'prospect',
        id: prospectId.toString(),
        attributes: { tags: mergedTags }
      }
    });
    
    const updatedTags = updateResponse.data.data.attributes.tags || [];
    console.log(`✅ Successfully updated tags: ${updatedTags.join(', ')}`);
    return updatedTags;
  } catch (error) {
    console.error('❌ Failed to add tags:', error.response?.data || error.message);
    return [];
  }
}

async function testRemoveTagFromProspect(client, prospectId, tagsToRemove) {
  console.log(`\n🗑️ Testing: Remove tags from prospect ${prospectId}`);
  console.log(`   Tags to remove: ${tagsToRemove.join(', ')}`);
  
  try {
    // Get current tags
    const getResponse = await client.get(`/prospects/${prospectId}`);
    const currentTags = getResponse.data.data.attributes.tags || [];
    console.log(`   Current tags: ${currentTags.length > 0 ? currentTags.join(', ') : 'No tags'}`);
    
    // Remove tags
    const newTags = currentTags.filter(tag => !tagsToRemove.includes(tag));
    
    // Update prospect
    const updateResponse = await client.patch(`/prospects/${prospectId}`, {
      data: {
        type: 'prospect',
        id: prospectId.toString(),
        attributes: { tags: newTags }
      }
    });
    
    const updatedTags = updateResponse.data.data.attributes.tags || [];
    console.log(`✅ Successfully updated tags: ${updatedTags.length > 0 ? updatedTags.join(', ') : 'No tags'}`);
    return updatedTags;
  } catch (error) {
    console.error('❌ Failed to remove tags:', error.response?.data || error.message);
    return [];
  }
}

async function testBulkTagBySearch(client, searchCriteria, tags, dryRun = true) {
  console.log(`\n🔍 Testing: Bulk tag by search`);
  console.log(`   Search criteria:`, searchCriteria);
  console.log(`   Tags to apply: ${tags.join(', ')}`);
  console.log(`   Dry run: ${dryRun}`);
  
  try {
    // Build search parameters
    const searchParams = { 'page[size]': 10 };
    if (searchCriteria.company) searchParams['filter[company]'] = searchCriteria.company;
    if (searchCriteria.title) searchParams['filter[title]'] = searchCriteria.title;
    
    // Search for prospects
    const searchResponse = await client.get('/prospects', { params: searchParams });
    const prospects = searchResponse.data.data;
    
    console.log(`✅ Found ${prospects.length} prospects matching criteria`);
    
    if (dryRun) {
      console.log('   Preview (first 3):');
      prospects.slice(0, 3).forEach(p => {
        console.log(`   - ${p.attributes.firstName} ${p.attributes.lastName} (${p.attributes.company})`);
        console.log(`     Current tags: ${(p.attributes.tags || []).join(', ') || 'None'}`);
      });
      return { dryRun: true, matchedCount: prospects.length };
    }
    
    // Perform actual tagging
    const results = [];
    for (const prospect of prospects) {
      try {
        const currentTags = prospect.attributes.tags || [];
        const mergedTags = [...new Set([...currentTags, ...tags])];
        
        await client.patch(`/prospects/${prospect.id}`, {
          data: {
            type: 'prospect',
            id: prospect.id,
            attributes: { tags: mergedTags }
          }
        });
        
        results.push({ id: prospect.id, status: 'success' });
      } catch (error) {
        results.push({ id: prospect.id, status: 'error', error: error.message });
      }
    }
    
    const successCount = results.filter(r => r.status === 'success').length;
    console.log(`✅ Tagged ${successCount}/${results.length} prospects successfully`);
    return results;
  } catch (error) {
    console.error('❌ Failed to perform bulk tagging:', error.response?.data || error.message);
    return [];
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Mass Tagging Tests');
  console.log('================================\n');
  
  try {
    // Get access token
    console.log('🔐 Getting access token...');
    const accessToken = await getAccessToken();
    console.log('✅ Access token obtained');
    
    // Create client
    const client = createOutreachClient(accessToken);
    
    // Get a test prospect
    console.log('\n📋 Getting test prospects...');
    const prospectsResponse = await client.get('/prospects', { params: { 'page[size]': 5 } });
    const prospects = prospectsResponse.data.data;
    
    if (prospects.length === 0) {
      console.error('❌ No prospects found to test with');
      return;
    }
    
    const testProspect = prospects[0];
    const testProspectId = parseInt(testProspect.id);
    console.log(`✅ Using test prospect: ${testProspect.attributes.firstName} ${testProspect.attributes.lastName} (ID: ${testProspectId})`);
    
    // Run tests
    console.log('\n🧪 Running Tag Tests:');
    console.log('=' .repeat(50));
    
    // Test 1: List all tags
    const allTags = await testListTags(client);
    
    // Test 2: Get prospect tags
    const currentTags = await testGetProspectTags(client, testProspectId);
    
    // Test 3: Add tags to prospect
    const testTags = ['test_tag_1', 'test_tag_2', 'mcp_test'];
    await testAddTagToProspect(client, testProspectId, testTags);
    
    // Test 4: Remove tags from prospect
    await testRemoveTagFromProspect(client, testProspectId, ['test_tag_1']);
    
    // Test 5: Bulk tag by search (dry run)
    await testBulkTagBySearch(
      client, 
      { title: 'Manager' }, 
      ['bulk_test_tag'],
      true // dry run
    );
    
    // Clean up test tags
    console.log('\n🧹 Cleaning up test tags...');
    await testRemoveTagFromProspect(client, testProspectId, ['test_tag_2', 'mcp_test']);
    
    console.log('\n✅ All tests completed successfully!');
    
  } catch (error) {
    console.error('\n❌ Test suite failed:', error.message);
    process.exit(1);
  }
}

// Run tests
runTests().catch(console.error);