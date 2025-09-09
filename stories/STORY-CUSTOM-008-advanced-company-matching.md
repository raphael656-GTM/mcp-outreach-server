# Story: Advanced Company Name Matching and Normalization

## Story ID: STORY-CUSTOM-008
## Priority: MEDIUM
## Estimated Hours: 8
## Category: Enhancement
## Workspace: workspace-company-matching

## User Story
As a B2B sales representative,
I want the system to match companies regardless of legal entity suffixes or name variations,
So that I can find prospects at "Microsoft" whether the data says "Microsoft Corp", "Microsoft Corporation", or "MSFT".

## Background
Company names in databases often include legal suffixes (Inc, LLC, Ltd), abbreviations, or alternate names. Current exact matching misses prospects when company names don't match exactly.

## Acceptance Criteria
- [ ] Remove legal entity suffixes (Inc, LLC, Corp, Ltd, etc.)
- [ ] Handle company abbreviations and acronyms
- [ ] Support company aliases and alternate names
- [ ] Match parent/subsidiary relationships
- [ ] Handle international company name formats
- [ ] Normalize punctuation and special characters
- [ ] Create company matching confidence scores
- [ ] Build company synonym dictionary

## Technical Requirements
1. Create company normalizer: `src/company/companyNormalizer.js`
2. Implement alias resolver: `src/company/aliasResolver.js`
3. Add subsidiary mapper: `src/company/subsidiaryMapper.js`
4. Create acronym detector: `src/company/acronymDetector.js`
5. Configuration: `config/companyMatching.json`
6. No modifications to existing search methods

## Implementation Details
```javascript
// src/company/companyNormalizer.js
class CompanyNormalizer {
  constructor(config = {}) {
    this.suffixes = new Set(config.suffixes || DEFAULT_SUFFIXES);
    this.commonWords = new Set(config.commonWords || COMMON_WORDS);
    this.aliasResolver = new AliasResolver(config.aliases);
    this.acronymDetector = new AcronymDetector();
  }

  normalize(companyName, options = {}) {
    if (!companyName || typeof companyName !== 'string') {
      return '';
    }

    let normalized = companyName;

    // Step 1: Basic cleaning
    normalized = this.basicClean(normalized);

    // Step 2: Remove legal suffixes
    normalized = this.removeLegalSuffixes(normalized);

    // Step 3: Expand or detect acronyms
    if (options.expandAcronyms) {
      normalized = this.expandAcronyms(normalized);
    }

    // Step 4: Remove common words if configured
    if (options.removeCommonWords) {
      normalized = this.removeCommonWords(normalized);
    }

    // Step 5: Normalize special characters
    normalized = this.normalizeSpecialChars(normalized);

    // Step 6: Apply casing
    normalized = this.normalizeCasing(normalized, options.casing);

    return normalized.trim();
  }

  basicClean(name) {
    // Remove extra spaces and trim
    let cleaned = name.replace(/\s+/g, ' ').trim();
    
    // Remove quotes
    cleaned = cleaned.replace(/['"]/g, '');
    
    // Normalize dashes and dots
    cleaned = cleaned.replace(/[\-\.]+/g, ' ');
    
    return cleaned;
  }

  removeLegalSuffixes(name) {
    // Sort suffixes by length (longest first) to match correctly
    const sortedSuffixes = Array.from(this.suffixes)
      .sort((a, b) => b.length - a.length);

    let result = name;
    
    for (const suffix of sortedSuffixes) {
      const pattern = new RegExp(
        `\\b${this.escapeRegex(suffix)}\\b\\.?$`, 
        'i'
      );
      result = result.replace(pattern, '').trim();
      
      // Also check with comma
      const commaPattern = new RegExp(
        `,\\s*${this.escapeRegex(suffix)}\\b\\.?$`, 
        'i'
      );
      result = result.replace(commaPattern, '').trim();
    }

    return result;
  }

  expandAcronyms(name) {
    // Check if entire name is an acronym
    if (this.acronymDetector.isAcronym(name)) {
      const expanded = this.acronymDetector.expand(name);
      if (expanded) {
        return expanded;
      }
    }

    // Check for acronyms within the name
    const words = name.split(' ');
    const expandedWords = words.map(word => {
      if (this.acronymDetector.isAcronym(word)) {
        return this.acronymDetector.expand(word) || word;
      }
      return word;
    });

    return expandedWords.join(' ');
  }

  removeCommonWords(name) {
    const words = name.split(' ');
    const filtered = words.filter(word => 
      !this.commonWords.has(word.toLowerCase())
    );
    
    // Keep at least one word
    return filtered.length > 0 ? filtered.join(' ') : name;
  }

  normalizeSpecialChars(name) {
    // Replace & with and
    let normalized = name.replace(/&/g, 'and');
    
    // Remove special characters but keep alphanumeric and spaces
    normalized = normalized.replace(/[^a-zA-Z0-9\s]/g, ' ');
    
    // Clean up multiple spaces
    normalized = normalized.replace(/\s+/g, ' ');
    
    return normalized;
  }

  normalizeCasing(name, casing = 'lower') {
    switch (casing) {
      case 'lower':
        return name.toLowerCase();
      case 'upper':
        return name.toUpperCase();
      case 'title':
        return this.toTitleCase(name);
      default:
        return name;
    }
  }

  toTitleCase(str) {
    return str.replace(/\w\S*/g, txt => 
      txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
    );
  }

  escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  getSimilarity(company1, company2) {
    const norm1 = this.normalize(company1);
    const norm2 = this.normalize(company2);
    
    if (norm1 === norm2) return 1.0;
    
    // Calculate Jaccard similarity
    const words1 = new Set(norm1.split(' '));
    const words2 = new Set(norm2.split(' '));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }
}

// src/company/aliasResolver.js
class AliasResolver {
  constructor(aliasData = {}) {
    this.aliases = new Map();
    this.reverseAliases = new Map();
    
    this.loadAliases(aliasData);
  }

  loadAliases(data) {
    // Load from configuration or database
    const defaultAliases = {
      'Microsoft Corporation': ['MSFT', 'Microsoft', 'Microsoft Corp'],
      'Amazon.com Inc': ['Amazon', 'AMZN', 'Amazon Web Services', 'AWS'],
      'Alphabet Inc': ['Google', 'GOOGL', 'Google LLC'],
      'Meta Platforms': ['Facebook', 'Meta', 'FB'],
      'International Business Machines': ['IBM', 'IBM Corporation'],
      'General Electric': ['GE', 'General Electric Company'],
      'Procter & Gamble': ['P&G', 'PG'],
      'Johnson & Johnson': ['J&J', 'JNJ']
    };

    const aliasesToLoad = { ...defaultAliases, ...data };

    for (const [primary, aliases] of Object.entries(aliasesToLoad)) {
      this.aliases.set(primary, new Set(aliases));
      
      // Build reverse lookup
      for (const alias of aliases) {
        this.reverseAliases.set(alias.toLowerCase(), primary);
      }
      
      // Also add the primary name to reverse lookup
      this.reverseAliases.set(primary.toLowerCase(), primary);
    }
  }

  resolve(companyName) {
    const normalized = companyName.toLowerCase().trim();
    
    // Check if it's an alias
    if (this.reverseAliases.has(normalized)) {
      return this.reverseAliases.get(normalized);
    }
    
    // Check partial matches
    for (const [alias, primary] of this.reverseAliases.entries()) {
      if (normalized.includes(alias) || alias.includes(normalized)) {
        return primary;
      }
    }
    
    return companyName;
  }

  getAllAliases(companyName) {
    const primary = this.resolve(companyName);
    return this.aliases.get(primary) || new Set([companyName]);
  }

  areRelated(company1, company2) {
    const primary1 = this.resolve(company1);
    const primary2 = this.resolve(company2);
    
    return primary1 === primary2;
  }
}

// src/company/subsidiaryMapper.js
class SubsidiaryMapper {
  constructor() {
    this.parentMap = new Map();
    this.subsidiaryMap = new Map();
    
    this.loadRelationships();
  }

  loadRelationships() {
    const relationships = {
      'Alphabet Inc': ['Google', 'YouTube', 'Waymo', 'Verily', 'Calico'],
      'Meta Platforms': ['Facebook', 'Instagram', 'WhatsApp', 'Oculus'],
      'Microsoft Corporation': ['LinkedIn', 'GitHub', 'Skype', 'Mojang'],
      'Amazon.com Inc': ['Whole Foods', 'Twitch', 'Ring', 'Zappos'],
      'Berkshire Hathaway': ['GEICO', 'Dairy Queen', 'Duracell', 'Fruit of the Loom']
    };

    for (const [parent, subsidiaries] of Object.entries(relationships)) {
      this.parentMap.set(parent, new Set(subsidiaries));
      
      for (const subsidiary of subsidiaries) {
        this.subsidiaryMap.set(subsidiary, parent);
      }
    }
  }

  getParent(company) {
    return this.subsidiaryMap.get(company) || null;
  }

  getSubsidiaries(company) {
    return this.parentMap.get(company) || new Set();
  }

  areInSameGroup(company1, company2) {
    // Check if they're the same
    if (company1 === company2) return true;
    
    // Check parent-subsidiary relationship
    const parent1 = this.getParent(company1);
    const parent2 = this.getParent(company2);
    
    if (parent1 === company2 || parent2 === company1) return true;
    if (parent1 && parent1 === parent2) return true;
    
    // Check if one is parent of the other
    const subs1 = this.getSubsidiaries(company1);
    const subs2 = this.getSubsidiaries(company2);
    
    if (subs1.has(company2) || subs2.has(company1)) return true;
    
    return false;
  }

  getAllRelatedCompanies(company) {
    const related = new Set([company]);
    
    // Add parent if exists
    const parent = this.getParent(company);
    if (parent) {
      related.add(parent);
      
      // Add all subsidiaries of parent (siblings)
      const siblings = this.getSubsidiaries(parent);
      siblings.forEach(s => related.add(s));
    }
    
    // Add subsidiaries if this is a parent
    const subsidiaries = this.getSubsidiaries(company);
    subsidiaries.forEach(s => related.add(s));
    
    return related;
  }
}

// Default configuration values
const DEFAULT_SUFFIXES = [
  'Inc', 'Incorporated', 'Corp', 'Corporation', 'Company', 'Co',
  'LLC', 'L.L.C.', 'LP', 'L.P.', 'LLP', 'L.L.P.',
  'Ltd', 'Limited', 'PLC', 'P.L.C.', 'AG', 'SA', 'S.A.',
  'GmbH', 'BV', 'B.V.', 'NV', 'N.V.', 'Pty', 'Proprietary',
  'Partners', 'Partnership', 'Group', 'Holdings', 'Enterprises',
  'Solutions', 'Services', 'Systems', 'Technologies', 'Tech',
  'International', 'Global', 'Worldwide'
];

const COMMON_WORDS = [
  'the', 'and', 'of', 'for', 'a', 'an'
];

module.exports = { 
  CompanyNormalizer, 
  AliasResolver, 
  SubsidiaryMapper 
};
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/company/companyNormalizer.js` - Normalization logic
- `src/company/aliasResolver.js` - Alias resolution
- `src/company/subsidiaryMapper.js` - Parent/subsidiary mapping
- `src/company/acronymDetector.js` - Acronym detection
- `src/company/companyMatcher.js` - Matching orchestration
- `config/companyMatching.json` - Configuration
- `data/companyAliases.json` - Alias database
- `test/company/companyNormalizer.test.js` - Unit tests

### Modified Files:
- None - Company matching layer wraps existing functionality

## Configuration
```json
// config/companyMatching.json
{
  "normalization": {
    "removeSuffixes": true,
    "expandAcronyms": true,
    "removeCommonWords": false,
    "casing": "lower"
  },
  "matching": {
    "similarityThreshold": 0.8,
    "checkAliases": true,
    "checkSubsidiaries": true,
    "fuzzyMatch": true
  },
  "data": {
    "aliasFile": "data/companyAliases.json",
    "subsidiaryFile": "data/subsidiaryRelationships.json",
    "updateInterval": 86400000
  }
}
```

## Testing Scenarios
```javascript
describe('CompanyNormalizer', () => {
  const normalizer = new CompanyNormalizer();

  test('removes legal suffixes', () => {
    expect(normalizer.normalize('Microsoft Corporation')).toBe('microsoft');
    expect(normalizer.normalize('Apple Inc.')).toBe('apple');
    expect(normalizer.normalize('Amazon.com, LLC')).toBe('amazoncom');
  });

  test('handles international formats', () => {
    expect(normalizer.normalize('Samsung Electronics Co., Ltd.')).toBe('samsung electronics');
    expect(normalizer.normalize('BMW AG')).toBe('bmw');
  });

  test('calculates similarity', () => {
    const sim = normalizer.getSimilarity('Microsoft Corp', 'Microsoft Corporation');
    expect(sim).toBeGreaterThan(0.9);
  });
});

describe('AliasResolver', () => {
  const resolver = new AliasResolver();

  test('resolves known aliases', () => {
    expect(resolver.resolve('MSFT')).toBe('Microsoft Corporation');
    expect(resolver.resolve('AWS')).toBe('Amazon.com Inc');
  });

  test('identifies related companies', () => {
    expect(resolver.areRelated('Google', 'Alphabet Inc')).toBe(true);
    expect(resolver.areRelated('FB', 'Meta')).toBe(true);
  });
});

describe('SubsidiaryMapper', () => {
  const mapper = new SubsidiaryMapper();

  test('finds parent companies', () => {
    expect(mapper.getParent('LinkedIn')).toBe('Microsoft Corporation');
    expect(mapper.getParent('Instagram')).toBe('Meta Platforms');
  });

  test('identifies same group companies', () => {
    expect(mapper.areInSameGroup('YouTube', 'Waymo')).toBe(true);
    expect(mapper.areInSameGroup('GitHub', 'LinkedIn')).toBe(true);
  });
});
```

## Success Metrics
- 90% match rate for company variations
- Support for 100+ company aliases
- Process 1000 company names per second
- Reduce company-related search failures by 40%

## Rollback Plan
- Feature flag: `ENABLE_ADVANCED_COMPANY_MATCHING=false`
- Normalizer can be bypassed for exact matching
- No changes to underlying data structures