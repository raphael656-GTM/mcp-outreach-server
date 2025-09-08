import { FuzzyMatcher } from '../src/fuzzy-matcher.js';

describe('FuzzyMatcher', () => {
  let fuzzyMatcher;

  beforeEach(() => {
    fuzzyMatcher = new FuzzyMatcher();
  });

  describe('normalizeName', () => {
    test('should remove titles', () => {
      expect(fuzzyMatcher.normalizeName('Dr. John Smith')).toBe('john smith');
      expect(fuzzyMatcher.normalizeName('Mr. Bob Johnson')).toBe('bob johnson');
      expect(fuzzyMatcher.normalizeName('Ms Sarah Connor')).toBe('sarah connor');
    });

    test('should handle special characters', () => {
      expect(fuzzyMatcher.normalizeName("O'Brien")).toBe("o'brien");
      expect(fuzzyMatcher.normalizeName('Mary-Jane Watson')).toBe('mary-jane watson');
      expect(fuzzyMatcher.normalizeName('John@Smith')).toBe('johnsmith');
    });

    test('should normalize spaces', () => {
      expect(fuzzyMatcher.normalizeName('John    Smith')).toBe('john smith');
      expect(fuzzyMatcher.normalizeName('  Jane  Doe  ')).toBe('jane doe');
    });
  });

  describe('areNicknames', () => {
    test('should match common nicknames', () => {
      expect(fuzzyMatcher.areNicknames('Bob', 'Robert')).toBe(true);
      expect(fuzzyMatcher.areNicknames('Bill', 'William')).toBe(true);
      expect(fuzzyMatcher.areNicknames('Mike', 'Michael')).toBe(true);
      expect(fuzzyMatcher.areNicknames('Liz', 'Elizabeth')).toBe(true);
    });

    test('should be bidirectional', () => {
      expect(fuzzyMatcher.areNicknames('Robert', 'Bob')).toBe(true);
      expect(fuzzyMatcher.areNicknames('William', 'Bill')).toBe(true);
    });

    test('should return false for non-nicknames', () => {
      expect(fuzzyMatcher.areNicknames('John', 'James')).toBe(false);
      expect(fuzzyMatcher.areNicknames('Sarah', 'Mary')).toBe(false);
    });

    test('should handle exact matches', () => {
      expect(fuzzyMatcher.areNicknames('John', 'John')).toBe(true);
      expect(fuzzyMatcher.areNicknames('Sarah', 'Sarah')).toBe(true);
    });
  });

  describe('levenshteinSimilarity', () => {
    test('should return 1 for identical strings', () => {
      expect(fuzzyMatcher.levenshteinSimilarity('John', 'John')).toBe(1);
    });

    test('should calculate similarity for similar strings', () => {
      const similarity = fuzzyMatcher.levenshteinSimilarity('John', 'Jon');
      expect(similarity).toBeGreaterThan(0.7);
      expect(similarity).toBeLessThan(1);
    });

    test('should handle typos', () => {
      const similarity = fuzzyMatcher.levenshteinSimilarity('Michael', 'Micheal');
      expect(similarity).toBeGreaterThan(0.8);
    });

    test('should return 0 for empty strings', () => {
      expect(fuzzyMatcher.levenshteinSimilarity('', 'John')).toBe(0);
      expect(fuzzyMatcher.levenshteinSimilarity('John', '')).toBe(0);
      expect(fuzzyMatcher.levenshteinSimilarity('', '')).toBe(0);
    });
  });

  describe('phoneticSimilarity', () => {
    test('should match phonetically similar names', () => {
      expect(fuzzyMatcher.phoneticSimilarity('Smith', 'Smyth')).toBeGreaterThan(0.7);
      expect(fuzzyMatcher.phoneticSimilarity('Catherine', 'Katherine')).toBeGreaterThan(0.7);
      expect(fuzzyMatcher.phoneticSimilarity('Jon', 'John')).toBeGreaterThan(0.6);
    });

    test('should not match dissimilar names', () => {
      expect(fuzzyMatcher.phoneticSimilarity('Smith', 'Johnson')).toBeLessThan(0.5);
      expect(fuzzyMatcher.phoneticSimilarity('Mary', 'Sarah')).toBeLessThan(0.5);
    });
  });

  describe('matchFullNames', () => {
    test('should match exact names', () => {
      const result = fuzzyMatcher.matchFullNames('John Smith', 'John Smith');
      expect(result.confidence).toBe(1.0);
      expect(result.matchType).toBe('exact');
    });

    test('should match names with nicknames', () => {
      const result = fuzzyMatcher.matchFullNames('Bob Smith', 'Robert Smith');
      expect(result.confidence).toBeGreaterThan(0.9);
      expect(result.details.nickname).toBe(true);
    });

    test('should handle middle names', () => {
      const result = fuzzyMatcher.matchFullNames('John Michael Smith', 'John M Smith');
      expect(result.confidence).toBeGreaterThan(0.8);
      expect(result.details.middleName).toBeGreaterThan(0.6);
    });

    test('should match with typos', () => {
      const result = fuzzyMatcher.matchFullNames('John Smyth', 'John Smith');
      expect(result.confidence).toBeGreaterThan(0.7);
    });

    test('should handle different name orders', () => {
      const result = fuzzyMatcher.matchFullNames('Sarah Jane Connor', 'Sarah Connor');
      expect(result.confidence).toBeGreaterThan(0.7);
    });

    test('should assign appropriate match types', () => {
      expect(fuzzyMatcher.matchFullNames('John Smith', 'John Smith').matchType).toBe('exact');
      expect(fuzzyMatcher.matchFullNames('John Smith', 'Jon Smith').matchType).toBe('strong');
      expect(fuzzyMatcher.matchFullNames('John Smith', 'J Smith').matchType).toBe('good');
    });
  });

  describe('matchWithInitials', () => {
    test('should match initials with full names', () => {
      expect(fuzzyMatcher.matchWithInitials('J. Smith', 'John Smith')).toBeGreaterThan(0.7);
      expect(fuzzyMatcher.matchWithInitials('John S.', 'John Smith')).toBeGreaterThan(0.7);
      expect(fuzzyMatcher.matchWithInitials('J. S.', 'John Smith')).toBeGreaterThan(0.6);
    });

    test('should match full names with initials', () => {
      expect(fuzzyMatcher.matchWithInitials('John Smith', 'J. Smith')).toBeGreaterThan(0.7);
      expect(fuzzyMatcher.matchWithInitials('John Smith', 'John S.')).toBeGreaterThan(0.7);
    });

    test('should handle multiple initials', () => {
      expect(fuzzyMatcher.matchWithInitials('J. M. Smith', 'John Michael Smith')).toBeGreaterThan(0.7);
    });
  });

  describe('matchCompanyNames', () => {
    test('should match identical companies', () => {
      expect(fuzzyMatcher.matchCompanyNames('Apple Inc', 'Apple Inc')).toBe(1.0);
    });

    test('should ignore common suffixes', () => {
      expect(fuzzyMatcher.matchCompanyNames('Apple Inc', 'Apple')).toBe(1.0);
      expect(fuzzyMatcher.matchCompanyNames('Microsoft Corporation', 'Microsoft')).toBe(1.0);
      expect(fuzzyMatcher.matchCompanyNames('Google LLC', 'Google')).toBe(1.0);
    });

    test('should handle subsidiary relationships', () => {
      expect(fuzzyMatcher.matchCompanyNames('Apple Inc', 'Apple Computer Inc')).toBeGreaterThan(0.8);
      expect(fuzzyMatcher.matchCompanyNames('Google', 'Google Cloud')).toBeGreaterThan(0.8);
    });

    test('should handle punctuation', () => {
      expect(fuzzyMatcher.matchCompanyNames('AT&T', 'ATT')).toBe(1.0);
      expect(fuzzyMatcher.matchCompanyNames('Barnes & Noble', 'Barnes Noble')).toBe(1.0);
    });
  });

  describe('findBestMatches', () => {
    test('should find and rank best matches', () => {
      const candidates = [
        'John Smith',
        'Jon Smith',
        'John Smyth',
        'Jane Smith',
        'Robert Johnson'
      ];
      
      const matches = fuzzyMatcher.findBestMatches('John Smith', candidates, 0.6);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].name).toBe('John Smith');
      expect(matches[0].confidence).toBe(1.0);
      
      // Should include similar matches
      const matchedNames = matches.map(m => m.name);
      expect(matchedNames).toContain('Jon Smith');
      expect(matchedNames).toContain('John Smyth');
      
      // Should not include dissimilar names
      expect(matchedNames).not.toContain('Robert Johnson');
    });

    test('should respect threshold', () => {
      const candidates = ['John Smith', 'Jane Doe', 'Robert Johnson'];
      
      const highThreshold = fuzzyMatcher.findBestMatches('John Smith', candidates, 0.9);
      const lowThreshold = fuzzyMatcher.findBestMatches('John Smith', candidates, 0.3);
      
      expect(highThreshold.length).toBeLessThanOrEqual(lowThreshold.length);
      expect(highThreshold[0].name).toBe('John Smith');
    });
  });

  describe('calculateEnhancedSimilarity', () => {
    test('should combine multiple similarity algorithms', () => {
      const similarity = fuzzyMatcher.calculateEnhancedSimilarity('John Smith', 'Jon Smith');
      expect(similarity).toBeGreaterThan(0.7);
      expect(similarity).toBeLessThanOrEqual(1.0);
    });

    test('should boost nickname matches', () => {
      const nicknameScore = fuzzyMatcher.calculateEnhancedSimilarity('Bob Smith', 'Robert Smith');
      const regularScore = fuzzyMatcher.calculateEnhancedSimilarity('Bob Smith', 'John Smith');
      expect(nicknameScore).toBeGreaterThan(regularScore);
    });

    test('should handle phonetic similarities', () => {
      const phoneticScore = fuzzyMatcher.calculateEnhancedSimilarity('Smith', 'Smyth');
      expect(phoneticScore).toBeGreaterThan(0.6);
    });

    test('should return 1 for identical strings', () => {
      expect(fuzzyMatcher.calculateEnhancedSimilarity('John Smith', 'John Smith')).toBe(1.0);
    });

    test('should handle empty strings', () => {
      expect(fuzzyMatcher.calculateEnhancedSimilarity('', 'John')).toBe(0);
      expect(fuzzyMatcher.calculateEnhancedSimilarity('John', '')).toBe(0);
    });
  });
});

describe('Integration Tests', () => {
  let fuzzyMatcher;

  beforeEach(() => {
    fuzzyMatcher = new FuzzyMatcher();
  });

  test('should handle real-world name variations', () => {
    const testCases = [
      { name1: 'Bob Johnson', name2: 'Robert Johnson', minScore: 0.9 },
      { name1: 'Mike O\'Brien', name2: 'Michael O\'Brien', minScore: 0.9 },
      { name1: 'Liz Smith-Jones', name2: 'Elizabeth Smith-Jones', minScore: 0.9 },
      { name1: 'J. Smith', name2: 'John Smith', minScore: 0.7 },
      { name1: 'Chris McDonald', name2: 'Christopher MacDonald', minScore: 0.7 },
      { name1: 'Jon Snow', name2: 'John Snow', minScore: 0.8 },
      { name1: 'Catherine Williams', name2: 'Katherine Williams', minScore: 0.7 }
    ];

    testCases.forEach(({ name1, name2, minScore }) => {
      const result = fuzzyMatcher.matchFullNames(name1, name2);
      expect(result.confidence).toBeGreaterThanOrEqual(minScore);
    });
  });

  test('should handle company name variations', () => {
    const testCases = [
      { company1: 'Apple Inc.', company2: 'Apple', expected: 1.0 },
      { company1: 'Microsoft Corporation', company2: 'Microsoft Corp', expected: 1.0 },
      { company1: 'Amazon Web Services', company2: 'Amazon', minScore: 0.8 },
      { company1: 'IBM', company2: 'International Business Machines', minScore: 0.3 },
      { company1: 'AT&T', company2: 'AT and T', expected: 1.0 }
    ];

    testCases.forEach(({ company1, company2, expected, minScore }) => {
      const score = fuzzyMatcher.matchCompanyNames(company1, company2);
      if (expected !== undefined) {
        expect(score).toBe(expected);
      } else if (minScore !== undefined) {
        expect(score).toBeGreaterThanOrEqual(minScore);
      }
    });
  });
});