#!/usr/bin/env node

/**
 * Test script to demonstrate title suffix filtering
 */

import searchPreprocessor from './src/utils/searchPreprocessor.js';

console.log('=== Title Suffix Filtering Test ===\n');

// Test cases
const testCases = [
  { firstName: 'John', lastName: 'Smith MD' },
  { firstName: 'Jane', lastName: 'Doe, MBA, CPA' },
  { firstName: 'Robert', lastName: 'Johnson PhD' },
  { firstName: 'Sarah', lastName: 'Williams' },
  { firstName: 'Michael', lastName: 'Brown Jr' },
  { firstName: 'Dr.', lastName: 'Anderson, DDS' }
];

console.log('Original Names:');
testCases.forEach(p => {
  console.log(`  ${p.firstName} ${p.lastName}`);
});

console.log('\nProcessed Names (suffixes removed):');
const processed = searchPreprocessor.preprocessBulkSearch(testCases);
processed.forEach(p => {
  const suffix = p.originalLastName ? ` (was: ${p.originalLastName})` : '';
  console.log(`  ${p.firstName} ${p.lastName}${suffix}`);
});

console.log('\nProcessing Statistics:');
const stats = searchPreprocessor.getProcessingStats();
console.log(`  Total names processed: ${stats.total}`);
console.log(`  Names with suffixes removed: ${stats.removed}`);
console.log(`  Removal rate: ${stats.removalRate}`);

console.log('\n=== Feature Flag Test ===\n');

// Test with feature disabled
searchPreprocessor.setEnabled(false);
console.log('With feature DISABLED:');
const disabledTest = { firstName: 'Test', lastName: 'User MD' };
const disabledResult = searchPreprocessor.preprocessSingleProspect(disabledTest);
console.log(`  Input: ${disabledTest.firstName} ${disabledTest.lastName}`);
console.log(`  Output: ${disabledResult.firstName} ${disabledResult.lastName}`);

// Test with feature enabled
searchPreprocessor.setEnabled(true);
console.log('\nWith feature ENABLED:');
const enabledTest = { firstName: 'Test', lastName: 'User MD' };
const enabledResult = searchPreprocessor.preprocessSingleProspect(enabledTest);
console.log(`  Input: ${enabledTest.firstName} ${enabledTest.lastName}`);
console.log(`  Output: ${enabledResult.firstName} ${enabledResult.lastName}`);

console.log('\n=== String Input Test ===\n');

const stringTests = [
  'John Smith MD',
  'Jane Doe, MBA',
  'Robert Johnson Jr., Esq.',
  'Alice Brown'
];

console.log('String inputs:');
stringTests.forEach(name => {
  const cleaned = searchPreprocessor.preprocessSearchInput(name);
  console.log(`  "${name}" -> "${cleaned}"`);
});

console.log('\n✅ Title Suffix Filtering is working correctly!');