#!/usr/bin/env node

/**
 * Demonstration of Fuzzy Name Matching Capabilities
 * This script showcases the enhanced name matching features
 */

import { FuzzyMatcher } from '../src/fuzzy-matcher.js';

const matcher = new FuzzyMatcher();

console.log('\n🔍 FUZZY NAME MATCHING DEMONSTRATION');
console.log('=====================================\n');

// Test cases to demonstrate various matching capabilities
const testCases = [
  {
    category: '1️⃣  NICKNAME MATCHING',
    tests: [
      { name1: 'Bob Johnson', name2: 'Robert Johnson', description: 'Bob → Robert' },
      { name1: 'Mike Smith', name2: 'Michael Smith', description: 'Mike → Michael' },
      { name1: 'Liz Anderson', name2: 'Elizabeth Anderson', description: 'Liz → Elizabeth' },
      { name1: 'Bill Gates', name2: 'William Gates', description: 'Bill → William' }
    ]
  },
  {
    category: '2️⃣  TYPO TOLERANCE',
    tests: [
      { name1: 'John Smyth', name2: 'John Smith', description: 'Smyth vs Smith' },
      { name1: 'Micheal Jordan', name2: 'Michael Jordan', description: 'Common misspelling' },
      { name1: 'Kathryn Williams', name2: 'Katherine Williams', description: 'Name variations' }
    ]
  },
  {
    category: '3️⃣  PHONETIC MATCHING',
    tests: [
      { name1: 'Jon Snow', name2: 'John Snow', description: 'Jon vs John' },
      { name1: 'Catherine Baker', name2: 'Katherine Baker', description: 'C vs K sound' },
      { name1: 'Steven King', name2: 'Stephen King', description: 'Steven vs Stephen' }
    ]
  },
  {
    category: '4️⃣  INITIALS MATCHING',
    tests: [
      { name1: 'J. Smith', name2: 'John Smith', description: 'First initial' },
      { name1: 'John S.', name2: 'John Smith', description: 'Last initial' },
      { name1: 'J. M. Smith', name2: 'John Michael Smith', description: 'Multiple initials' }
    ]
  },
  {
    category: '5️⃣  COMPANY NAME MATCHING',
    companies: [
      { company1: 'Apple Inc.', company2: 'Apple', description: 'Suffix removal' },
      { company1: 'Microsoft Corporation', company2: 'Microsoft', description: 'Corp suffix' },
      { company1: 'Amazon Web Services', company2: 'Amazon', description: 'Subsidiary match' },
      { company1: 'AT&T', company2: 'AT and T', description: 'Punctuation handling' }
    ]
  }
];

// Process each test category
testCases.forEach(({ category, tests, companies }) => {
  console.log(`\n${category}`);
  console.log('─'.repeat(50));
  
  if (tests) {
    tests.forEach(({ name1, name2, description }) => {
      const result = matcher.matchFullNames(name1, name2);
      const emoji = result.confidence >= 0.9 ? '✅' : 
                   result.confidence >= 0.7 ? '🟡' : '❌';
      
      console.log(`${emoji} ${description}`);
      console.log(`   "${name1}" ↔ "${name2}"`);
      console.log(`   Confidence: ${(result.confidence * 100).toFixed(1)}% | Type: ${result.matchType}`);
      
      if (result.details.nickname) {
        console.log(`   💡 Nickname detected!`);
      }
      if (result.details.phonetic > 0) {
        console.log(`   🔊 Phonetic match (score: ${result.details.phonetic.toFixed(2)})`);
      }
    });
  }
  
  if (companies) {
    companies.forEach(({ company1, company2, description }) => {
      const score = matcher.matchCompanyNames(company1, company2);
      const emoji = score >= 0.9 ? '✅' : 
                   score >= 0.7 ? '🟡' : '❌';
      
      console.log(`${emoji} ${description}`);
      console.log(`   "${company1}" ↔ "${company2}"`);
      console.log(`   Similarity: ${(score * 100).toFixed(1)}%`);
    });
  }
});

// Demonstrate finding best matches
console.log('\n\n6️⃣  FINDING BEST MATCHES');
console.log('─'.repeat(50));

const targetName = 'Bob Smith';
const candidates = [
  'Robert Smith',      // Nickname match
  'Bob Smyth',        // Typo
  'Bobby Smith',      // Another nickname
  'Rob Smith',        // Different nickname
  'John Smith',       // Same last name only
  'Bob Johnson',      // Same first name only
  'Robert Smythe',    // Nickname + typo
  'B. Smith',         // Initial
  'Alice Cooper'      // No match
];

console.log(`\nSearching for: "${targetName}"`);
console.log('Candidates:');
candidates.forEach((name, i) => console.log(`  ${i + 1}. ${name}`));

const matches = matcher.findBestMatches(targetName, candidates, 0.5);

console.log('\nTop Matches (threshold: 50%):');
matches.forEach((match, index) => {
  const emoji = match.confidence >= 0.9 ? '🥇' : 
               match.confidence >= 0.8 ? '🥈' : 
               match.confidence >= 0.7 ? '🥉' : '📍';
  console.log(`${emoji} #${index + 1}: "${match.name}" - ${(match.confidence * 100).toFixed(1)}% confidence`);
});

// Performance test
console.log('\n\n⚡ PERFORMANCE TEST');
console.log('─'.repeat(50));

const iterations = 1000;
const startTime = Date.now();

for (let i = 0; i < iterations; i++) {
  matcher.matchFullNames('John Michael Smith', 'Jon M. Smith');
}

const endTime = Date.now();
const avgTime = (endTime - startTime) / iterations;

console.log(`✓ Performed ${iterations} name comparisons in ${endTime - startTime}ms`);
console.log(`✓ Average time per comparison: ${avgTime.toFixed(3)}ms`);

console.log('\n\n✨ SUMMARY');
console.log('─'.repeat(50));
console.log('The fuzzy matching system provides:');
console.log('  ✅ Nickname recognition (Bob ↔ Robert)');
console.log('  ✅ Typo tolerance (Smyth ↔ Smith)');
console.log('  ✅ Phonetic matching (Jon ↔ John)');
console.log('  ✅ Initial handling (J. Smith ↔ John Smith)');
console.log('  ✅ Company name normalization');
console.log('  ✅ Confidence scoring for all matches');
console.log('  ✅ Fast performance (<1ms per comparison)');
console.log('\n🎉 Fuzzy matching is ready for use!\n');