#!/usr/bin/env node

/**
 * Name Parser Test Suite
 * Tests the enhanced name parsing and matching capabilities
 */

import NameParser from '../src/name-parser.js';
import NameMatcher from '../src/name-matcher.js';

const nameParser = new NameParser();
const nameMatcher = new NameMatcher();

// Color codes for terminal output
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const RESET = '\x1b[0m';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, expected, actual) {
  totalTests++;
  if (condition) {
    console.log(`${GREEN}✓${RESET} ${testName}`);
    passedTests++;
  } else {
    console.log(`${RED}✗${RESET} ${testName}`);
    console.log(`  Expected: ${JSON.stringify(expected)}`);
    console.log(`  Actual: ${JSON.stringify(actual)}`);
    failedTests++;
  }
}

function testNameParsing() {
  console.log(`\n${BLUE}=== Name Parsing Tests ===${RESET}\n`);
  
  // Simple Western names
  let result = nameParser.parseName('John Smith');
  assert(
    result.firstName === 'john' && result.lastName === 'smith',
    'Simple two-part name',
    { firstName: 'john', lastName: 'smith' },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Name with middle name
  result = nameParser.parseName('John Michael Smith');
  assert(
    result.firstName === 'john' && 
    result.middleNames.length === 1 && 
    result.middleNames[0] === 'michael' &&
    result.lastName === 'smith',
    'Name with middle name',
    { firstName: 'john', middleNames: ['michael'], lastName: 'smith' },
    { firstName: result.firstName, middleNames: result.middleNames, lastName: result.lastName }
  );
  
  // Name with prefix
  result = nameParser.parseName('Dr. John Smith');
  assert(
    result.prefix === 'dr' && result.firstName === 'john' && result.lastName === 'smith',
    'Name with prefix (Dr.)',
    { prefix: 'dr', firstName: 'john', lastName: 'smith' },
    { prefix: result.prefix, firstName: result.firstName, lastName: result.lastName }
  );
  
  // Name with suffix
  result = nameParser.parseName('John Smith Jr');
  assert(
    result.firstName === 'john' && result.lastName === 'smith' && result.suffix === 'jr',
    'Name with suffix (Jr)',
    { firstName: 'john', lastName: 'smith', suffix: 'jr' },
    { firstName: result.firstName, lastName: result.lastName, suffix: result.suffix }
  );
  
  // Name with Roman numeral suffix
  result = nameParser.parseName('John Smith III');
  assert(
    result.firstName === 'john' && result.lastName === 'smith' && result.suffix === 'iii',
    'Name with Roman numeral suffix',
    { firstName: 'john', lastName: 'smith', suffix: 'iii' },
    { firstName: result.firstName, lastName: result.lastName, suffix: result.suffix }
  );
  
  // Compound surname with "van"
  result = nameParser.parseName('John van Der Berg');
  assert(
    result.firstName === 'john' && result.lastName === 'van der berg',
    'Compound surname with "van"',
    { firstName: 'john', lastName: 'van der berg' },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Spanish compound surname
  result = nameParser.parseName('Maria de la Cruz');
  assert(
    result.firstName === 'maria' && result.lastName === 'de la cruz',
    'Spanish compound surname',
    { firstName: 'maria', lastName: 'de la cruz' },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Irish name with O'
  result = nameParser.parseName("Patrick O'Brien");
  assert(
    result.firstName === 'patrick' && result.lastName === "o'brien",
    'Irish name with O\'',
    { firstName: 'patrick', lastName: "o'brien" },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Scottish name with Mac
  result = nameParser.parseName('John MacLeod');
  assert(
    result.firstName === 'john' && result.lastName === 'macleod',
    'Scottish name with Mac',
    { firstName: 'john', lastName: 'macleod' },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Hyphenated surname
  result = nameParser.parseName('Mary Smith-Jones');
  assert(
    result.firstName === 'mary' && result.lastName === 'smith-jones',
    'Hyphenated surname',
    { firstName: 'mary', lastName: 'smith-jones' },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Complex name with everything
  result = nameParser.parseName('Prof. John Michael van Der Berg Jr.');
  assert(
    result.prefix === 'prof' && 
    result.firstName === 'john' && 
    result.middleNames.length === 1 &&
    result.lastName === 'van der berg' && 
    result.suffix === 'jr',
    'Complex name with prefix, middle, compound surname, and suffix',
    { prefix: 'prof', firstName: 'john', middleNames: ['michael'], lastName: 'van der berg', suffix: 'jr' },
    { prefix: result.prefix, firstName: result.firstName, middleNames: result.middleNames, lastName: result.lastName, suffix: result.suffix }
  );
  
  // Single name
  result = nameParser.parseName('Madonna');
  assert(
    result.firstName === 'madonna' && !result.lastName,
    'Single name',
    { firstName: 'madonna', lastName: null },
    { firstName: result.firstName, lastName: result.lastName }
  );
}

function testNameVariations() {
  console.log(`\n${BLUE}=== Name Variation Tests ===${RESET}\n`);
  
  const parsed = nameParser.parseName('Robert Smith');
  const variations = nameParser.generateVariations(parsed);
  
  const hasNickname = variations.some(v => v.firstName === 'bob' && v.type === 'nickname');
  assert(
    hasNickname,
    'Generate nickname variation (Robert → Bob)',
    true,
    hasNickname
  );
  
  const parsed2 = nameParser.parseName('Bill Johnson');
  const variations2 = nameParser.generateVariations(parsed2);
  
  const hasFormal = variations2.some(v => v.firstName === 'william' && v.type === 'formal');
  assert(
    hasFormal,
    'Generate formal name from nickname (Bill → William)',
    true,
    hasFormal
  );
}

function testFuzzyMatching() {
  console.log(`\n${BLUE}=== Fuzzy Matching Tests ===${RESET}\n`);
  
  // Exact match
  let result = nameMatcher.matchNames('John', 'John');
  assert(
    result.match && result.confidence === 1.0,
    'Exact name match',
    { match: true, confidence: 1.0 },
    { match: result.match, confidence: result.confidence }
  );
  
  // Case insensitive
  result = nameMatcher.matchNames('john', 'JOHN');
  assert(
    result.match && result.confidence === 1.0,
    'Case insensitive match',
    { match: true, confidence: 1.0 },
    { match: result.match, confidence: result.confidence }
  );
  
  // Typo tolerance (1 character difference)
  result = nameMatcher.matchNames('John', 'Johm');
  assert(
    result.confidence > 0.7,
    'Typo tolerance (1 char difference)',
    { minConfidence: 0.7 },
    { confidence: result.confidence }
  );
  
  // Similar names
  result = nameMatcher.matchNames('Catherine', 'Katherine');
  assert(
    result.confidence > 0.6,
    'Similar names (Catherine vs Katherine)',
    { minConfidence: 0.6 },
    { confidence: result.confidence }
  );
  
  // Phonetic match
  result = nameMatcher.phoneticMatch('Smith', 'Smyth', 'soundex');
  assert(
    result === true,
    'Phonetic match (Smith vs Smyth)',
    true,
    result
  );
  
  // Full name matching
  const name1 = { firstName: 'John', lastName: 'Smith' };
  const name2 = { firstName: 'Jon', lastName: 'Smith' };
  const fullResult = nameMatcher.matchFullNames(name1, name2);
  assert(
    fullResult.overall.confidence > 0.8,
    'Full name fuzzy match (John Smith vs Jon Smith)',
    { minConfidence: 0.8 },
    { confidence: fullResult.overall.confidence }
  );
}

function testLevenshteinDistance() {
  console.log(`\n${BLUE}=== Levenshtein Distance Tests ===${RESET}\n`);
  
  assert(
    nameMatcher.levenshteinDistance('kitten', 'sitting') === 3,
    'Levenshtein distance: kitten → sitting',
    3,
    nameMatcher.levenshteinDistance('kitten', 'sitting')
  );
  
  assert(
    nameMatcher.levenshteinDistance('Saturday', 'Sunday') === 3,
    'Levenshtein distance: Saturday → Sunday',
    3,
    nameMatcher.levenshteinDistance('Saturday', 'Sunday')
  );
  
  assert(
    nameMatcher.levenshteinDistance('', 'abc') === 3,
    'Levenshtein distance: empty → abc',
    3,
    nameMatcher.levenshteinDistance('', 'abc')
  );
}

function testJaroWinkler() {
  console.log(`\n${BLUE}=== Jaro-Winkler Similarity Tests ===${RESET}\n`);
  
  const similarity1 = nameMatcher.jaroWinklerSimilarity('MARTHA', 'MARHTA');
  assert(
    similarity1 > 0.95,
    'Jaro-Winkler: MARTHA vs MARHTA',
    { minSimilarity: 0.95 },
    { similarity: similarity1 }
  );
  
  const similarity2 = nameMatcher.jaroWinklerSimilarity('DIXON', 'DICKSONX');
  assert(
    similarity2 > 0.75,
    'Jaro-Winkler: DIXON vs DICKSONX',
    { minSimilarity: 0.75 },
    { similarity: similarity2 }
  );
}

function testSoundex() {
  console.log(`\n${BLUE}=== Soundex Tests ===${RESET}\n`);
  
  assert(
    nameMatcher.soundex('Robert') === 'R163',
    'Soundex: Robert',
    'R163',
    nameMatcher.soundex('Robert')
  );
  
  assert(
    nameMatcher.soundex('Rupert') === 'R163',
    'Soundex: Rupert (same as Robert)',
    'R163',
    nameMatcher.soundex('Rupert')
  );
  
  assert(
    nameMatcher.soundex('Smith') === nameMatcher.soundex('Smythe'),
    'Soundex: Smith vs Smythe should match',
    true,
    nameMatcher.soundex('Smith') === nameMatcher.soundex('Smythe')
  );
}

function testEdgeCases() {
  console.log(`\n${BLUE}=== Edge Cases ===${RESET}\n`);
  
  // Empty string
  let result = nameParser.parseName('');
  assert(
    result.firstName === null && result.lastName === null,
    'Empty string parsing',
    { firstName: null, lastName: null },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Only spaces
  result = nameParser.parseName('   ');
  assert(
    result.firstName === null && result.lastName === null,
    'Only spaces parsing',
    { firstName: null, lastName: null },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Numbers in name
  result = nameParser.parseName('John Smith 2nd');
  assert(
    result.firstName === 'john' && (result.lastName === 'smith' || result.lastName === '2nd'),
    'Name with "2nd"',
    { firstName: 'john', lastNameOptions: ['smith', '2nd'] },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // Very long name
  result = nameParser.parseName('John Paul George Ringo Harrison Lennon McCartney Starr');
  assert(
    result.firstName === 'john' && result.lastName === 'starr',
    'Very long name',
    { firstName: 'john', hasMiddleNames: true, lastName: 'starr' },
    { firstName: result.firstName, hasMiddleNames: result.middleNames.length > 0, lastName: result.lastName }
  );
}

function testNameFormatting() {
  console.log(`\n${BLUE}=== Name Formatting Tests ===${RESET}\n`);
  
  const parsed = nameParser.parseName('dr. john michael smith jr.');
  
  const formal = nameParser.formatName(parsed, 'formal');
  assert(
    formal === 'Dr John Michael Smith JR',
    'Format formal name',
    'Dr John Michael Smith JR',
    formal
  );
  
  const casual = nameParser.formatName(parsed, 'casual');
  assert(
    casual === 'John Smith',
    'Format casual name',
    'John Smith',
    casual
  );
  
  const lastFirst = nameParser.formatName(parsed, 'lastFirst');
  assert(
    lastFirst === 'Smith, John Michael',
    'Format last, first name',
    'Smith, John Michael',
    lastFirst
  );
}

function testInternationalNames() {
  console.log(`\n${BLUE}=== International Name Tests ===${RESET}\n`);
  
  // Asian pattern detection
  let result = nameParser.parseName('Kim Jong Un');
  assert(
    result.pattern === 'asian',
    'Detect Asian name pattern',
    'asian',
    result.pattern
  );
  
  // Arabic name with Al-
  result = nameParser.parseName('Mohammed Al-Rahman');
  assert(
    result.firstName === 'mohammed' && result.lastName === 'al-rahman',
    'Arabic name with Al-',
    { firstName: 'mohammed', lastName: 'al-rahman' },
    { firstName: result.firstName, lastName: result.lastName }
  );
  
  // German name with von
  result = nameParser.parseName('Otto von Bismarck');
  assert(
    result.firstName === 'otto' && result.lastName === 'von bismarck',
    'German name with von',
    { firstName: 'otto', lastName: 'von bismarck' },
    { firstName: result.firstName, lastName: result.lastName }
  );
}

// Run all tests
function runAllTests() {
  console.log(`${YELLOW}Starting Name Parser Test Suite...${RESET}`);
  
  testNameParsing();
  testNameVariations();
  testFuzzyMatching();
  testLevenshteinDistance();
  testJaroWinkler();
  testSoundex();
  testEdgeCases();
  testNameFormatting();
  testInternationalNames();
  
  // Summary
  console.log(`\n${BLUE}=== Test Summary ===${RESET}`);
  console.log(`Total Tests: ${totalTests}`);
  console.log(`${GREEN}Passed: ${passedTests}${RESET}`);
  console.log(`${RED}Failed: ${failedTests}${RESET}`);
  
  if (failedTests === 0) {
    console.log(`\n${GREEN}✨ All tests passed! ✨${RESET}`);
    process.exit(0);
  } else {
    console.log(`\n${RED}❌ Some tests failed. Please review the output above.${RESET}`);
    process.exit(1);
  }
}

// Run tests
runAllTests();