const NameProcessor = require('../../src/utils/nameProcessor');

describe('NameProcessor', () => {
  let processor;

  beforeEach(() => {
    processor = new NameProcessor();
    processor.resetStats();
  });

  describe('suffix removal', () => {
    test('removes MD suffix', () => {
      const result = processor.cleanProspectName('John Smith MD');
      expect(result.cleaned).toBe('John Smith');
      expect(result.suffixesRemoved).toBe(true);
    });

    test('removes MD with period', () => {
      const result = processor.cleanProspectName('John Smith M.D.');
      expect(result.cleaned).toBe('John Smith');
      expect(result.suffixesRemoved).toBe(true);
    });

    test('removes MBA with comma', () => {
      const result = processor.cleanProspectName('Jane Doe, MBA');
      expect(result.cleaned).toBe('Jane Doe');
      expect(result.suffixesRemoved).toBe(true);
    });

    test('handles multiple suffixes', () => {
      const result = processor.cleanProspectName('Robert Johnson, PhD, MD');
      expect(result.cleaned).toBe('Robert Johnson');
      expect(result.suffixesRemoved).toBe(true);
    });

    test('handles multiple suffixes without commas', () => {
      const result = processor.cleanProspectName('Sarah Williams PhD MD MBA');
      expect(result.cleaned).toBe('Sarah Williams');
      expect(result.suffixesRemoved).toBe(true);
    });

    test('preserves names without suffixes', () => {
      const result = processor.cleanProspectName('Alice Brown');
      expect(result.cleaned).toBe('Alice Brown');
      expect(result.suffixesRemoved).toBe(false);
    });

    test('handles null and empty inputs', () => {
      expect(processor.cleanName(null)).toBe(null);
      expect(processor.cleanName('')).toBe('');
      expect(processor.cleanName(undefined)).toBe(undefined);
    });

    test('removes various suffix formats', () => {
      expect(processor.cleanName('John Smith, Jr.')).toBe('John Smith');
      expect(processor.cleanName('Jane Doe III')).toBe('Jane Doe');
      expect(processor.cleanName('Bob Johnson-PhD')).toBe('Bob Johnson');
      expect(processor.cleanName('Mary Smith Sr')).toBe('Mary Smith');
      expect(processor.cleanName('Tom Wilson Esq')).toBe('Tom Wilson');
    });

    test('handles edge cases', () => {
      expect(processor.cleanName('MD')).toBe('MD'); // Just "MD" alone shouldn't be removed
      expect(processor.cleanName('John MD Smith')).toBe('John MD Smith'); // MD in middle shouldn't be removed
      expect(processor.cleanName('John Smith-MD')).toBe('John Smith');
      expect(processor.cleanName('John Smith,MD')).toBe('John Smith');
    });

    test('handles professional certifications', () => {
      expect(processor.cleanName('Alice Johnson CPA')).toBe('Alice Johnson');
      expect(processor.cleanName('Bob Smith, PMP')).toBe('Bob Smith');
      expect(processor.cleanName('Carol Davis RN BSN')).toBe('Carol Davis');
      expect(processor.cleanName('David Lee, CFA, FRM')).toBe('David Lee');
    });

    test('handles medical professionals', () => {
      expect(processor.cleanName('Dr. Sarah Johnson MD')).toBe('Dr. Sarah Johnson');
      expect(processor.cleanName('Michael Brown DDS')).toBe('Michael Brown');
      expect(processor.cleanName('Lisa White, DVM')).toBe('Lisa White');
      expect(processor.cleanName('James Black DO')).toBe('James Black');
    });

    test('handles academic degrees', () => {
      expect(processor.cleanName('Professor Smith PhD')).toBe('Professor Smith');
      expect(processor.cleanName('Dr. Jones, Ed.D.')).toBe('Dr. Jones');
      expect(processor.cleanName('Mary Johnson MSW')).toBe('Mary Johnson');
      expect(processor.cleanName('Tom Davis, MPH, MSN')).toBe('Tom Davis');
    });
  });

  describe('bulk processing', () => {
    test('processes multiple prospects', () => {
      const prospects = [
        { firstName: 'John', lastName: 'Smith MD' },
        { firstName: 'Jane', lastName: 'Doe, MBA' },
        { firstName: 'Bob', lastName: 'Johnson' }
      ];

      const cleaned = processor.cleanBulkProspects(prospects);
      
      expect(cleaned[0].lastName).toBe('Smith');
      expect(cleaned[1].lastName).toBe('Doe');
      expect(cleaned[2].lastName).toBe('Johnson');
    });

    test('preserves original names when configured', () => {
      const prospect = { firstName: 'John', lastName: 'Smith MD' };
      const cleaned = processor.cleanProspectData(prospect);
      
      expect(cleaned.lastName).toBe('Smith');
      expect(cleaned.originalLastName).toBe('Smith MD');
    });

    test('handles prospects with firstName suffixes', () => {
      const prospect = { firstName: 'John Jr', lastName: 'Smith' };
      const cleaned = processor.cleanProspectData(prospect);
      
      expect(cleaned.firstName).toBe('John');
      expect(cleaned.lastName).toBe('Smith');
      expect(cleaned.originalFirstName).toBe('John Jr');
    });

    test('handles prospects with fullName field', () => {
      const prospect = { fullName: 'John Smith, MD, PhD' };
      const cleaned = processor.cleanProspectData(prospect);
      
      expect(cleaned.fullName).toBe('John Smith');
      expect(cleaned.originalFullName).toBe('John Smith, MD, PhD');
    });

    test('handles empty arrays and invalid input', () => {
      expect(processor.cleanBulkProspects([])).toEqual([]);
      expect(processor.cleanBulkProspects(null)).toBe(null);
      expect(processor.cleanBulkProspects('not an array')).toBe('not an array');
    });
  });

  describe('statistics', () => {
    test('tracks removal statistics', () => {
      processor.cleanName('John Smith MD');
      processor.cleanName('Jane Doe');
      processor.cleanName('Bob Johnson, PhD');
      processor.cleanName('Alice Brown');
      processor.cleanName('Charlie Davis, MBA, CPA');
      
      const stats = processor.getStats();
      expect(stats.total).toBe(5);
      expect(stats.removed).toBe(3);
      expect(stats.removalRate).toBe('60.00%');
    });

    test('resets statistics', () => {
      processor.cleanName('John Smith MD');
      processor.cleanName('Jane Doe MBA');
      
      let stats = processor.getStats();
      expect(stats.total).toBe(2);
      expect(stats.removed).toBe(2);
      
      processor.resetStats();
      stats = processor.getStats();
      expect(stats.total).toBe(0);
      expect(stats.removed).toBe(0);
      expect(stats.removalRate).toBe('0%');
    });
  });

  describe('utility methods', () => {
    test('detects if name contains suffix', () => {
      expect(processor.containsSuffix('John Smith MD')).toBe(true);
      expect(processor.containsSuffix('Jane Doe, MBA')).toBe(true);
      expect(processor.containsSuffix('Bob Johnson')).toBe(false);
      expect(processor.containsSuffix('')).toBe(false);
      expect(processor.containsSuffix(null)).toBe(false);
    });

    test('extracts suffixes from name', () => {
      const suffixes1 = processor.extractSuffixes('John Smith, MD, PhD');
      expect(suffixes1).toContain('MD');
      expect(suffixes1).toContain('PhD');
      
      const suffixes2 = processor.extractSuffixes('Jane Doe MBA CPA');
      expect(suffixes2).toContain('MBA');
      expect(suffixes2).toContain('CPA');
      
      const suffixes3 = processor.extractSuffixes('Bob Johnson');
      expect(suffixes3).toEqual([]);
    });
  });

  describe('configuration', () => {
    test('respects enabled flag', () => {
      const disabledProcessor = new NameProcessor({
        enabled: false,
        suffixes: ['MD', 'PhD']
      });
      
      const result = disabledProcessor.cleanProspectName('John Smith MD');
      expect(result.cleaned).toBe('John Smith MD');
      expect(result.suffixesRemoved).toBe(false);
    });

    test('uses custom suffix list', () => {
      const customProcessor = new NameProcessor({
        enabled: true,
        suffixes: ['TEST', 'CUSTOM'],
        caseSensitive: false,
        logRemovals: false
      });
      
      expect(customProcessor.cleanName('John Smith TEST')).toBe('John Smith');
      expect(customProcessor.cleanName('Jane Doe CUSTOM')).toBe('Jane Doe');
      expect(customProcessor.cleanName('Bob Johnson MD')).toBe('Bob Johnson MD'); // MD not in custom list
    });

    test('handles case sensitivity', () => {
      const caseSensitiveProcessor = new NameProcessor({
        enabled: true,
        suffixes: ['MD'],
        caseSensitive: true,
        logRemovals: false
      });
      
      expect(caseSensitiveProcessor.cleanName('John Smith MD')).toBe('John Smith');
      expect(caseSensitiveProcessor.cleanName('Jane Doe md')).toBe('Jane Doe md'); // lowercase not removed
    });
  });
});

// Run tests if this file is executed directly
if (require.main === module) {
  const { execSync } = require('child_process');
  try {
    execSync('npm test -- test/utils/nameProcessor.test.js', { stdio: 'inherit' });
  } catch (error) {
    process.exit(1);
  }
}