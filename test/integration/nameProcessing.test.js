const searchPreprocessor = require('../../src/utils/searchPreprocessor');

describe('Search Preprocessor Integration', () => {
  
  beforeEach(() => {
    // Reset stats before each test
    searchPreprocessor.resetStats();
    // Ensure preprocessor is enabled
    searchPreprocessor.setEnabled(true);
  });

  describe('single prospect preprocessing', () => {
    test('preprocesses single prospect object', () => {
      const input = {
        firstName: 'John',
        lastName: 'Smith, MD',
        email: 'john.smith@example.com',
        company: 'Acme Corp'
      };

      const processed = searchPreprocessor.preprocessSearchInput(input);
      
      expect(processed.lastName).toBe('Smith');
      expect(processed.originalLastName).toBe('Smith, MD');
      expect(processed.email).toBe('john.smith@example.com');
      expect(processed.company).toBe('Acme Corp');
    });

    test('preprocesses prospect with multiple suffixes', () => {
      const input = {
        firstName: 'Dr.',
        lastName: 'Johnson, PhD, MD',
        title: 'Chief Medical Officer'
      };

      const processed = searchPreprocessor.preprocessSearchInput(input);
      
      expect(processed.firstName).toBe('Dr.');
      expect(processed.lastName).toBe('Johnson');
      expect(processed.originalLastName).toBe('Johnson, PhD, MD');
    });

    test('handles prospects without suffixes', () => {
      const input = {
        firstName: 'Alice',
        lastName: 'Brown',
        email: 'alice.brown@example.com'
      };

      const processed = searchPreprocessor.preprocessSearchInput(input);
      
      expect(processed.firstName).toBe('Alice');
      expect(processed.lastName).toBe('Brown');
      expect(processed.originalLastName).toBeUndefined(); // No suffix, so no original saved
    });

    test('preprocesses string input', () => {
      const processed = searchPreprocessor.preprocessSearchInput('John Smith MD');
      expect(processed).toBe('John Smith');
    });
  });

  describe('bulk prospect preprocessing', () => {
    test('preprocesses bulk prospects array', () => {
      const prospects = [
        { firstName: 'Dr.', lastName: 'Smith MD' },
        { firstName: 'Jane', lastName: 'Doe, MBA, CPA' },
        { firstName: 'Bob', lastName: 'Johnson' },
        { firstName: 'Carol', lastName: 'White PhD' }
      ];

      const processed = searchPreprocessor.preprocessBulkSearch(prospects);
      
      expect(processed[0].lastName).toBe('Smith');
      expect(processed[0].originalLastName).toBe('Smith MD');
      
      expect(processed[1].lastName).toBe('Doe');
      expect(processed[1].originalLastName).toBe('Doe, MBA, CPA');
      
      expect(processed[2].lastName).toBe('Johnson');
      expect(processed[2].originalLastName).toBeUndefined();
      
      expect(processed[3].lastName).toBe('White');
      expect(processed[3].originalLastName).toBe('White PhD');
    });

    test('tracks statistics for bulk processing', () => {
      const prospects = [
        { firstName: 'John', lastName: 'Smith MD' },
        { firstName: 'Jane', lastName: 'Doe' },
        { firstName: 'Bob', lastName: 'Johnson PhD' },
        { firstName: 'Alice', lastName: 'Brown' },
        { firstName: 'Charlie', lastName: 'Davis MBA' }
      ];

      searchPreprocessor.preprocessBulkSearch(prospects);
      
      const stats = searchPreprocessor.getProcessingStats();
      expect(stats.total).toBe(10); // 5 firstNames + 5 lastNames
      expect(stats.removed).toBe(3); // Smith MD, Johnson PhD, Davis MBA
      expect(stats.removalRate).toBe('30.00%');
    });

    test('handles empty arrays', () => {
      const processed = searchPreprocessor.preprocessBulkSearch([]);
      expect(processed).toEqual([]);
    });

    test('handles invalid input gracefully', () => {
      expect(searchPreprocessor.preprocessBulkSearch(null)).toBe(null);
      expect(searchPreprocessor.preprocessBulkSearch(undefined)).toBe(undefined);
      expect(searchPreprocessor.preprocessBulkSearch('not an array')).toBe('not an array');
    });
  });

  describe('feature flag control', () => {
    test('respects enabled flag', () => {
      searchPreprocessor.setEnabled(false);
      
      const input = { firstName: 'John', lastName: 'Smith MD' };
      const processed = searchPreprocessor.preprocessSearchInput(input);
      
      expect(processed.lastName).toBe('Smith MD'); // Not processed when disabled
      expect(searchPreprocessor.isEnabled()).toBe(false);
    });

    test('can be re-enabled', () => {
      searchPreprocessor.setEnabled(false);
      expect(searchPreprocessor.isEnabled()).toBe(false);
      
      searchPreprocessor.setEnabled(true);
      expect(searchPreprocessor.isEnabled()).toBe(true);
      
      const input = { firstName: 'John', lastName: 'Smith MD' };
      const processed = searchPreprocessor.preprocessSearchInput(input);
      
      expect(processed.lastName).toBe('Smith'); // Processed when re-enabled
    });

    test('respects environment variable', () => {
      // Save original value
      const originalEnv = process.env.ENABLE_NAME_SUFFIX_FILTER;
      
      // Test with feature disabled
      process.env.ENABLE_NAME_SUFFIX_FILTER = 'false';
      const SearchPreprocessor = require('../../src/utils/searchPreprocessor').constructor;
      const newProcessor = new SearchPreprocessor();
      
      expect(newProcessor.isEnabled()).toBe(false);
      
      // Restore original value
      if (originalEnv !== undefined) {
        process.env.ENABLE_NAME_SUFFIX_FILTER = originalEnv;
      } else {
        delete process.env.ENABLE_NAME_SUFFIX_FILTER;
      }
    });
  });

  describe('suffix detection utilities', () => {
    test('checks for suffixes in names', () => {
      expect(searchPreprocessor.checkForSuffixes('John Smith MD')).toBe(true);
      expect(searchPreprocessor.checkForSuffixes('Jane Doe, MBA')).toBe(true);
      expect(searchPreprocessor.checkForSuffixes('Bob Johnson')).toBe(false);
    });

    test('extracts suffixes from names', () => {
      const suffixes1 = searchPreprocessor.extractSuffixes('John Smith, MD, PhD');
      expect(suffixes1).toContain('MD');
      expect(suffixes1).toContain('PhD');
      
      const suffixes2 = searchPreprocessor.extractSuffixes('Jane Doe MBA CPA');
      expect(suffixes2).toContain('MBA');
      expect(suffixes2).toContain('CPA');
      
      const suffixes3 = searchPreprocessor.extractSuffixes('Bob Johnson');
      expect(suffixes3).toEqual([]);
    });
  });

  describe('complex scenarios', () => {
    test('handles prospects with all name fields', () => {
      const input = {
        firstName: 'John Jr',
        lastName: 'Smith III',
        fullName: 'John Smith Jr III MD',
        name: 'Dr. John Smith, MD'
      };

      const processed = searchPreprocessor.preprocessSearchInput(input);
      
      expect(processed.firstName).toBe('John');
      expect(processed.originalFirstName).toBe('John Jr');
      expect(processed.lastName).toBe('Smith');
      expect(processed.originalLastName).toBe('Smith III');
      expect(processed.fullName).toBe('John Smith');
      expect(processed.originalFullName).toBe('John Smith Jr III MD');
      expect(processed.name).toBe('Dr. John Smith');
      expect(processed.originalName).toBe('Dr. John Smith, MD');
    });

    test('processes mixed array of prospect formats', () => {
      const prospects = [
        { firstName: 'John', lastName: 'Smith MD' },
        { fullName: 'Jane Doe, MBA' },
        { name: 'Bob Johnson PhD' },
        'Alice Brown CPA', // String format
        { firstName: 'Charlie', lastName: 'Davis' }
      ];

      const processed = searchPreprocessor.preprocessSearchInput(prospects);
      
      expect(processed[0].lastName).toBe('Smith');
      expect(processed[1].fullName).toBe('Jane Doe');
      expect(processed[2].name).toBe('Bob Johnson');
      expect(processed[3]).toBe('Alice Brown'); // String processed directly
      expect(processed[4].lastName).toBe('Davis');
    });

    test('handles real-world name variations', () => {
      const testCases = [
        { input: 'John Smith, M.D., Ph.D.', expected: 'John Smith' },
        { input: 'Jane Doe MBA, CPA', expected: 'Jane Doe' },
        { input: 'Robert Johnson Jr., Esq.', expected: 'Robert Johnson' },
        { input: 'Dr. Sarah Williams-Jones PhD', expected: 'Dr. Sarah Williams-Jones' },
        { input: 'Michael O\'Brien III', expected: 'Michael O\'Brien' },
        { input: 'María García López, MD', expected: 'María García López' }
      ];

      testCases.forEach(({ input, expected }) => {
        const result = searchPreprocessor.preprocessSearchInput(input);
        expect(result).toBe(expected);
      });
    });
  });

  describe('statistics and monitoring', () => {
    test('accumulates statistics across operations', () => {
      searchPreprocessor.preprocessSearchInput('John Smith MD');
      searchPreprocessor.preprocessSearchInput('Jane Doe');
      searchPreprocessor.preprocessBulkSearch([
        { firstName: 'Bob', lastName: 'Johnson PhD' },
        { firstName: 'Alice', lastName: 'Brown' }
      ]);

      const stats = searchPreprocessor.getProcessingStats();
      expect(stats.total).toBe(6); // 2 single + 4 from bulk (2 first + 2 last)
      expect(stats.removed).toBe(2); // Smith MD and Johnson PhD
    });

    test('can reset statistics', () => {
      searchPreprocessor.preprocessSearchInput('John Smith MD');
      searchPreprocessor.preprocessSearchInput('Jane Doe MBA');
      
      let stats = searchPreprocessor.getProcessingStats();
      expect(stats.total).toBeGreaterThan(0);
      
      searchPreprocessor.resetStats();
      stats = searchPreprocessor.getProcessingStats();
      expect(stats.total).toBe(0);
      expect(stats.removed).toBe(0);
    });
  });
});

// Run tests if this file is executed directly
if (require.main === module) {
  const { execSync } = require('child_process');
  try {
    execSync('npm test -- test/integration/nameProcessing.test.js', { stdio: 'inherit' });
  } catch (error) {
    process.exit(1);
  }
}