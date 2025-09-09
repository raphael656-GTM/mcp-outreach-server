# Story: Fuzzy Name Matching for Improved Search

## Story ID: STORY-CUSTOM-002
## Priority: HIGH
## Estimated Hours: 12
## Category: Feature Enhancement
## Workspace: workspace-fuzzy-matching

## User Story
As a sales manager using the Outreach MCP tool,
I want the system to find prospects even when there are minor typos or variations in name spelling,
So that I don't miss potential matches due to data entry errors or name variations.

## Background
Current search requires exact name matches, which fails when there are typos (e.g., "Jon" vs "John"), alternate spellings (e.g., "Catherine" vs "Katherine"), or data entry errors.

## Acceptance Criteria
- [ ] Implement Levenshtein distance algorithm for name similarity
- [ ] Add configurable similarity threshold (default 85%)
- [ ] Create new search tier for fuzzy matches
- [ ] Return similarity scores with fuzzy matches
- [ ] Support both first name and last name fuzzy matching
- [ ] Add performance optimizations for large-scale searches
- [ ] Include comprehensive unit tests

## Technical Requirements
1. Create fuzzy matching module: `src/fuzzy/fuzzyMatcher.js`
2. Implement similarity scoring: `src/fuzzy/similarityScorer.js`
3. Add fuzzy search tier: `src/fuzzy/fuzzySearchTier.js`
4. Configuration: `config/fuzzyMatchConfig.json`
5. No modifications to existing exact match code

## Implementation Details
```javascript
// src/fuzzy/fuzzyMatcher.js
class FuzzyMatcher {
  constructor(config = {}) {
    this.threshold = config.threshold || 0.85;
    this.maxDistance = config.maxDistance || 3;
  }

  calculateLevenshtein(str1, str2) {
    const matrix = [];
    const len1 = str1.length;
    const len2 = str2.length;

    if (len1 === 0) return len2;
    if (len2 === 0) return len1;

    // Initialize matrix
    for (let i = 0; i <= len2; i++) {
      matrix[i] = [i];
    }
    for (let j = 0; j <= len1; j++) {
      matrix[0][j] = j;
    }

    // Calculate distances
    for (let i = 1; i <= len2; i++) {
      for (let j = 1; j <= len1; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[len2][len1];
  }

  getSimilarityScore(str1, str2) {
    if (!str1 || !str2) return 0;
    
    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();
    
    if (s1 === s2) return 1.0;
    
    const distance = this.calculateLevenshtein(s1, s2);
    const maxLen = Math.max(s1.length, s2.length);
    
    return 1 - (distance / maxLen);
  }

  isMatch(name1, name2, threshold = null) {
    const score = this.getSimilarityScore(name1, name2);
    return score >= (threshold || this.threshold);
  }

  findBestMatches(searchName, candidateNames, limit = 5) {
    const scores = candidateNames.map(candidate => ({
      name: candidate,
      score: this.getSimilarityScore(searchName, candidate)
    }));

    return scores
      .filter(item => item.score >= this.threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}

// src/fuzzy/fuzzySearchTier.js
class FuzzySearchTier {
  constructor(fuzzyMatcher) {
    this.matcher = fuzzyMatcher;
  }

  async searchWithFuzzyMatching(prospect, outreachClient) {
    // First get broader results
    const broadParams = {
      'page[size]': 50
    };

    // Add partial name if available
    if (prospect.firstName) {
      broadParams['filter[firstName][starts_with]'] = prospect.firstName.substring(0, 3);
    }
    if (prospect.lastName) {
      broadParams['filter[lastName][starts_with]'] = prospect.lastName.substring(0, 3);
    }

    const response = await outreachClient.get('/prospects', { params: broadParams });
    const candidates = response.data.data;

    // Score each candidate
    const scoredMatches = candidates.map(candidate => {
      const firstNameScore = this.matcher.getSimilarityScore(
        prospect.firstName,
        candidate.attributes.firstName
      );
      const lastNameScore = this.matcher.getSimilarityScore(
        prospect.lastName,
        candidate.attributes.lastName
      );
      
      const totalScore = (firstNameScore + lastNameScore) / 2;

      return {
        prospect: candidate,
        scores: {
          firstName: firstNameScore,
          lastName: lastNameScore,
          total: totalScore
        }
      };
    });

    // Filter and sort by score
    const matches = scoredMatches
      .filter(m => m.scores.total >= this.matcher.threshold)
      .sort((a, b) => b.scores.total - a.scores.total);

    return {
      searchType: 'fuzzy',
      threshold: this.matcher.threshold,
      matches: matches,
      bestMatch: matches[0] || null
    };
  }
}

module.exports = { FuzzyMatcher, FuzzySearchTier };
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/fuzzy/fuzzyMatcher.js` - Core fuzzy matching logic
- `src/fuzzy/similarityScorer.js` - Scoring algorithms
- `src/fuzzy/fuzzySearchTier.js` - Search tier implementation
- `src/fuzzy/phonetic.js` - Phonetic matching support
- `config/fuzzyMatchConfig.json` - Configuration
- `test/fuzzy/fuzzyMatcher.test.js` - Unit tests
- `test/fuzzy/fuzzySearchTier.test.js` - Integration tests

### Modified Files:
- None - Completely isolated module

## Testing Scenarios
```javascript
// test/fuzzy/fuzzyMatcher.test.js
describe('FuzzyMatcher', () => {
  const matcher = new FuzzyMatcher({ threshold: 0.85 });

  test('exact match returns score of 1', () => {
    expect(matcher.getSimilarityScore('John', 'John')).toBe(1.0);
  });

  test('detects typos', () => {
    expect(matcher.getSimilarityScore('John', 'Jhon')).toBeGreaterThan(0.85);
  });

  test('handles case differences', () => {
    expect(matcher.getSimilarityScore('SMITH', 'smith')).toBe(1.0);
  });

  test('detects similar names', () => {
    expect(matcher.isMatch('Catherine', 'Katherine')).toBe(true);
  });

  test('rejects dissimilar names', () => {
    expect(matcher.isMatch('John', 'Michael')).toBe(false);
  });
});
```

## Configuration
```json
// config/fuzzyMatchConfig.json
{
  "enabled": true,
  "threshold": 0.85,
  "maxDistance": 3,
  "algorithms": {
    "levenshtein": true,
    "jaroWinkler": false,
    "phonetic": false
  },
  "performance": {
    "maxCandidates": 100,
    "cacheResults": true,
    "cacheTTL": 300
  }
}
```

## Performance Considerations
- Fuzzy matching only triggered after exact match fails
- Limited to top 50-100 candidates to prevent performance issues
- Results cached for 5 minutes
- Async processing for bulk operations

## Success Metrics
- 30% increase in successful prospect matches
- Average fuzzy match time under 200ms
- 90% accuracy for names with 1-2 character differences

## Rollback Plan
- Feature flag: `ENABLE_FUZZY_MATCHING=false`
- Fuzzy tier can be skipped in search cascade
- No impact on existing exact match functionality