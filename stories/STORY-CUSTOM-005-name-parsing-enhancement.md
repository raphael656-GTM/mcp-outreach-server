# Story: Enhanced Name Parsing for International Support

## Story ID: STORY-CUSTOM-005
## Priority: MEDIUM
## Estimated Hours: 8
## Category: Enhancement
## Workspace: workspace-name-parsing

## User Story
As a global sales team member,
I want the system to intelligently parse full names into first/last components,
So that I can search for prospects regardless of name format or cultural conventions.

## Background
Current system struggles with full names, middle names, initials, and international name formats. Need intelligent parsing that handles "John Smith", "Smith, John", "John Q. Smith", "María García López", etc.

## Acceptance Criteria
- [ ] Parse full names into first, middle, and last name components
- [ ] Handle various name formats (First Last, Last, First, etc.)
- [ ] Support international naming conventions
- [ ] Handle middle names and initials correctly
- [ ] Support hyphenated and compound names
- [ ] Handle prefixes (Dr., Mr., Ms.) and suffixes (Jr., III)
- [ ] Provide confidence scores for parsing results
- [ ] Add comprehensive test coverage for edge cases

## Technical Requirements
1. Create name parser module: `src/parsing/nameParser.js`
2. Implement cultural rules: `src/parsing/culturalNameRules.js`
3. Add format detector: `src/parsing/nameFormatDetector.js`
4. Create name components: `src/parsing/nameComponents.js`
5. Configuration: `config/nameParsingRules.json`
6. No modifications to existing search code

## Implementation Details
```javascript
// src/parsing/nameParser.js
class NameParser {
  constructor(config = {}) {
    this.rules = new CulturalNameRules(config);
    this.formatDetector = new NameFormatDetector();
    this.prefixes = new Set(config.prefixes || DEFAULT_PREFIXES);
    this.suffixes = new Set(config.suffixes || DEFAULT_SUFFIXES);
  }

  parse(fullName, options = {}) {
    if (!fullName || typeof fullName !== 'string') {
      return this.createEmptyResult();
    }

    // Clean and normalize
    const cleaned = this.cleanName(fullName);
    
    // Detect format
    const format = this.formatDetector.detect(cleaned);
    
    // Parse based on detected format
    let result;
    switch (format) {
      case 'lastCommaFirst':
        result = this.parseLastCommaFirst(cleaned);
        break;
      case 'firstMiddleLast':
        result = this.parseFirstMiddleLast(cleaned);
        break;
      case 'firstLast':
        result = this.parseFirstLast(cleaned);
        break;
      case 'singleName':
        result = this.parseSingleName(cleaned);
        break;
      case 'asian':
        result = this.parseAsianName(cleaned, options.culture);
        break;
      case 'hispanic':
        result = this.parseHispanicName(cleaned);
        break;
      default:
        result = this.parseGeneric(cleaned);
    }

    // Add metadata
    result.originalInput = fullName;
    result.format = format;
    result.confidence = this.calculateConfidence(result);
    
    return result;
  }

  cleanName(name) {
    // Remove extra whitespace
    let cleaned = name.trim().replace(/\s+/g, ' ');
    
    // Handle special characters
    cleaned = cleaned.replace(/['"]/g, '');
    
    return cleaned;
  }

  parseFirstMiddleLast(name) {
    const parts = name.split(' ');
    const result = {
      prefix: null,
      firstName: null,
      middleName: null,
      lastName: null,
      suffix: null,
      nickName: null
    };

    let currentIndex = 0;

    // Check for prefix
    if (this.prefixes.has(parts[currentIndex]?.toLowerCase())) {
      result.prefix = parts[currentIndex];
      currentIndex++;
    }

    // Check for suffix at the end
    let suffixIndex = parts.length;
    while (suffixIndex > currentIndex + 1) {
      if (this.suffixes.has(parts[suffixIndex - 1]?.toLowerCase())) {
        result.suffix = parts.slice(suffixIndex - 1).join(' ');
        suffixIndex--;
      } else {
        break;
      }
    }

    const nameParts = parts.slice(currentIndex, suffixIndex);

    if (nameParts.length === 1) {
      result.firstName = nameParts[0];
    } else if (nameParts.length === 2) {
      result.firstName = nameParts[0];
      result.lastName = nameParts[1];
    } else if (nameParts.length === 3) {
      result.firstName = nameParts[0];
      result.middleName = nameParts[1];
      result.lastName = nameParts[2];
    } else if (nameParts.length > 3) {
      result.firstName = nameParts[0];
      result.middleName = nameParts.slice(1, -1).join(' ');
      result.lastName = nameParts[nameParts.length - 1];
    }

    // Detect nicknames (e.g., "Bob (Robert)")
    const nickMatch = name.match(/\(([^)]+)\)/);
    if (nickMatch) {
      result.nickName = nickMatch[1];
      // Clean up the name parts
      Object.keys(result).forEach(key => {
        if (result[key] && typeof result[key] === 'string') {
          result[key] = result[key].replace(/\([^)]+\)/, '').trim();
        }
      });
    }

    return result;
  }

  parseLastCommaFirst(name) {
    const parts = name.split(',').map(p => p.trim());
    
    if (parts.length !== 2) {
      return this.parseGeneric(name);
    }

    const result = {
      prefix: null,
      firstName: null,
      middleName: null,
      lastName: parts[0],
      suffix: null,
      nickName: null
    };

    const firstParts = parts[1].split(' ');
    
    if (firstParts.length === 1) {
      result.firstName = firstParts[0];
    } else {
      result.firstName = firstParts[0];
      result.middleName = firstParts.slice(1).join(' ');
    }

    return result;
  }

  parseHispanicName(name) {
    // Handle Spanish/Portuguese naming conventions
    // firstName middleName paternalSurname maternalSurname
    const parts = name.split(' ');
    const result = {
      prefix: null,
      firstName: null,
      middleName: null,
      lastName: null,
      paternalSurname: null,
      maternalSurname: null,
      suffix: null,
      nickName: null
    };

    // Common Spanish connectors
    const connectors = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
    
    // Group parts with connectors
    const grouped = [];
    let current = [];
    
    for (const part of parts) {
      if (connectors.has(part.toLowerCase()) && current.length > 0) {
        current.push(part);
      } else {
        if (current.length > 0) {
          grouped.push(current.join(' '));
        }
        current = [part];
      }
    }
    if (current.length > 0) {
      grouped.push(current.join(' '));
    }

    // Assign based on number of groups
    if (grouped.length === 2) {
      result.firstName = grouped[0];
      result.lastName = grouped[1];
    } else if (grouped.length === 3) {
      result.firstName = grouped[0];
      result.paternalSurname = grouped[1];
      result.maternalSurname = grouped[2];
      result.lastName = `${grouped[1]} ${grouped[2]}`;
    } else if (grouped.length === 4) {
      result.firstName = grouped[0];
      result.middleName = grouped[1];
      result.paternalSurname = grouped[2];
      result.maternalSurname = grouped[3];
      result.lastName = `${grouped[2]} ${grouped[3]}`;
    } else {
      return this.parseGeneric(name);
    }

    return result;
  }

  parseAsianName(name, culture = 'generic') {
    // Handle Asian naming conventions (family name first)
    const parts = name.split(' ');
    const result = {
      prefix: null,
      firstName: null,
      middleName: null,
      lastName: null,
      familyName: null,
      givenName: null,
      suffix: null,
      nickName: null
    };

    if (culture === 'chinese' || culture === 'korean') {
      // Family name first (usually 1 character for Korean, 1-2 for Chinese)
      if (parts.length === 2) {
        result.familyName = parts[0];
        result.givenName = parts[1];
        result.lastName = parts[0];
        result.firstName = parts[1];
      } else if (parts.length === 3) {
        // Could be Western order or Asian order
        // Use heuristics to determine
        if (this.isLikelyAsianFamilyName(parts[0])) {
          result.familyName = parts[0];
          result.givenName = parts.slice(1).join(' ');
          result.lastName = parts[0];
          result.firstName = parts.slice(1).join(' ');
        } else {
          return this.parseFirstMiddleLast(name);
        }
      }
    } else if (culture === 'japanese') {
      // Similar to Chinese/Korean but may have different patterns
      if (parts.length === 2) {
        result.familyName = parts[0];
        result.givenName = parts[1];
        result.lastName = parts[0];
        result.firstName = parts[1];
      }
    }

    return result;
  }

  isLikelyAsianFamilyName(name) {
    // Common Asian family names
    const commonFamilyNames = new Set([
      'wang', 'li', 'zhang', 'liu', 'chen', 'yang', 'huang', 'zhao', 'wu', 'zhou',
      'kim', 'lee', 'park', 'choi', 'jung', 'kang', 'cho', 'yoon', 'jang',
      'tanaka', 'suzuki', 'takahashi', 'sato', 'watanabe', 'ito', 'yamamoto'
    ]);
    
    return commonFamilyNames.has(name.toLowerCase()) || name.length <= 2;
  }

  calculateConfidence(result) {
    let confidence = 0;
    
    // Higher confidence for more complete parsing
    if (result.firstName) confidence += 0.4;
    if (result.lastName) confidence += 0.4;
    if (result.middleName) confidence += 0.1;
    if (result.format !== 'generic') confidence += 0.1;
    
    return Math.min(confidence, 1.0);
  }

  createEmptyResult() {
    return {
      prefix: null,
      firstName: null,
      middleName: null,
      lastName: null,
      suffix: null,
      nickName: null,
      originalInput: null,
      format: 'unknown',
      confidence: 0
    };
  }
}

// Default prefixes and suffixes
const DEFAULT_PREFIXES = [
  'mr', 'mrs', 'ms', 'miss', 'dr', 'prof', 'professor',
  'rev', 'reverend', 'fr', 'father', 'sr', 'sister',
  'sir', 'dame', 'lord', 'lady', 'hon', 'honorable'
];

const DEFAULT_SUFFIXES = [
  'jr', 'sr', 'ii', 'iii', 'iv', 'v',
  'md', 'phd', 'esq', 'cpa', 'mba'
];

module.exports = NameParser;
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/parsing/nameParser.js` - Core parsing logic
- `src/parsing/culturalNameRules.js` - Cultural-specific rules
- `src/parsing/nameFormatDetector.js` - Format detection
- `src/parsing/nameComponents.js` - Name component definitions
- `src/parsing/nameDatabase.js` - Common names database
- `config/nameParsingRules.json` - Configuration
- `test/parsing/nameParser.test.js` - Unit tests

### Modified Files:
- None - Completely isolated module

## Testing Scenarios
```javascript
describe('NameParser', () => {
  const parser = new NameParser();

  test('parses simple first last', () => {
    const result = parser.parse('John Smith');
    expect(result.firstName).toBe('John');
    expect(result.lastName).toBe('Smith');
  });

  test('parses last, first format', () => {
    const result = parser.parse('Smith, John');
    expect(result.firstName).toBe('John');
    expect(result.lastName).toBe('Smith');
  });

  test('handles middle names', () => {
    const result = parser.parse('John Quincy Adams');
    expect(result.firstName).toBe('John');
    expect(result.middleName).toBe('Quincy');
    expect(result.lastName).toBe('Adams');
  });

  test('handles Hispanic names', () => {
    const result = parser.parse('María García López');
    expect(result.firstName).toBe('María');
    expect(result.paternalSurname).toBe('García');
    expect(result.maternalSurname).toBe('López');
  });

  test('handles Asian names', () => {
    const result = parser.parse('Kim Jong Un', { culture: 'korean' });
    expect(result.familyName).toBe('Kim');
    expect(result.givenName).toBe('Jong Un');
  });

  test('handles prefixes and suffixes', () => {
    const result = parser.parse('Dr. John Smith Jr.');
    expect(result.prefix).toBe('Dr.');
    expect(result.firstName).toBe('John');
    expect(result.lastName).toBe('Smith');
    expect(result.suffix).toBe('Jr.');
  });
});
```

## Success Metrics
- 95% accuracy on Western names
- 85% accuracy on international names
- Parse 1000 names per second
- Support for 20+ cultural naming conventions

## Rollback Plan
- Feature flag: `USE_ENHANCED_NAME_PARSING=false`
- Fallback to simple space-split parsing
- No impact on existing search functionality