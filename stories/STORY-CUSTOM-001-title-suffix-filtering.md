# Story: Title Suffix Filtering for Prospect Names

## Story ID: STORY-CUSTOM-001
## Priority: HIGH
## Estimated Hours: 8
## Category: Feature Enhancement
## Workspace: workspace-suffix-filter

## User Story
As a sales rep using the Outreach MCP tool,
I want professional titles and degrees (MD, MBA, PhD, CPA, JD, etc.) to be automatically filtered out from prospect names during search,
So that my searches are more accurate and match the actual names in the database.

## Background
Currently, when searching for prospects, titles and degrees included in the name field can cause search failures. For example, searching for "John Smith, MD" will miss matches for "John Smith" in the database.

## Acceptance Criteria
- [ ] Create a comprehensive list of common professional suffixes (MD, MBA, PhD, CPA, JD, PE, RN, DDS, etc.)
- [ ] Implement a name cleaning function that removes these suffixes before search
- [ ] Apply this cleaning to all prospect search methods (single and bulk)
- [ ] Preserve the original input for display purposes
- [ ] Add unit tests for the suffix removal function
- [ ] Document the list of filtered suffixes in the code

## Technical Requirements
1. Create a new utility module: `src/utils/nameProcessor.js`
2. Implement `cleanProspectName()` function
3. Create integration point in `src/utils/searchPreprocessor.js`
4. Add configuration file: `config/titleSuffixes.json`
5. Maintain backward compatibility with existing API

## Implementation Details
```javascript
// src/utils/nameProcessor.js
const TITLE_SUFFIXES = require('../config/titleSuffixes.json');

class NameProcessor {
  constructor() {
    this.suffixPattern = this.buildSuffixPattern();
  }

  buildSuffixPattern() {
    const suffixes = TITLE_SUFFIXES.suffixes.join('|');
    return new RegExp(`[,\\s-]+(${suffixes})\\.?$`, 'gi');
  }

  cleanProspectName(fullName) {
    if (!fullName) return '';
    
    // Store original for logging
    const original = fullName;
    
    // Remove suffixes
    let cleaned = fullName.replace(this.suffixPattern, '');
    
    // Clean up extra whitespace
    cleaned = cleaned.trim().replace(/\s+/g, ' ');
    
    return {
      original,
      cleaned,
      suffixesRemoved: original !== cleaned
    };
  }

  cleanBulkNames(prospects) {
    return prospects.map(p => ({
      ...p,
      firstName: this.cleanName(p.firstName),
      lastName: this.cleanName(p.lastName)
    }));
  }

  cleanName(name) {
    if (!name) return name;
    const result = this.cleanProspectName(name);
    return result.cleaned;
  }
}

module.exports = NameProcessor;
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/utils/nameProcessor.js` - Main implementation
- `src/utils/searchPreprocessor.js` - Integration layer
- `config/titleSuffixes.json` - Configuration
- `test/utils/nameProcessor.test.js` - Unit tests
- `test/integration/nameProcessing.test.js` - Integration tests

### Modified Files (Isolated Changes):
- None - Uses preprocessor pattern for integration

## Testing Scenarios
```javascript
// test/utils/nameProcessor.test.js
describe('NameProcessor', () => {
  test('removes MD suffix', () => {
    expect(processor.cleanName('John Smith MD')).toBe('John Smith');
  });
  
  test('removes MBA with comma', () => {
    expect(processor.cleanName('Jane Doe, MBA')).toBe('Jane Doe');
  });
  
  test('handles multiple suffixes', () => {
    expect(processor.cleanName('Bob Johnson, PhD, MD')).toBe('Bob Johnson');
  });
  
  test('preserves names without suffixes', () => {
    expect(processor.cleanName('Alice Brown')).toBe('Alice Brown');
  });
});
```

## Configuration File
```json
// config/titleSuffixes.json
{
  "suffixes": [
    "MD", "M.D", "PhD", "Ph.D", "MBA", "M.B.A",
    "CPA", "C.P.A", "JD", "J.D", "PE", "P.E",
    "RN", "R.N", "DDS", "D.D.S", "DVM", "D.V.M",
    "DO", "D.O", "PharmD", "Pharm.D", "DPT", "D.P.T",
    "OD", "O.D", "DC", "D.C", "PsyD", "Psy.D",
    "LCSW", "LMFT", "LPC", "NP", "PA", "PA-C",
    "Esq", "Jr", "Sr", "II", "III", "IV", "V"
  ]
}
```

## Dependencies
- No external NPM packages required
- Uses Node.js built-in modules only

## Integration Strategy
- Preprocessor pattern ensures no direct modification of existing search code
- Can be enabled/disabled via environment variable
- Backwards compatible with existing functionality

## Success Metrics
- 95% of searches with title suffixes successfully match prospects
- No performance degradation in search operations
- Zero breaking changes to existing API

## Rollback Plan
- Feature flag: `ENABLE_NAME_SUFFIX_FILTER=false`
- Preprocessor can be bypassed without code changes
- Original search behavior preserved