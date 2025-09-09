# Story: Search Priority Restructure

## Story ID: STORY-CUSTOM-003
## Priority: MEDIUM
## Estimated Hours: 6
## Category: Enhancement
## Workspace: workspace-search-priority

## User Story
As a sales operations manager,
I want the search to prioritize name matches over email matches,
So that prospects are primarily found by their names with email as a last resort fallback.

## Background
Current search uses email too early in the search cascade. Email should be the absolute last resort after all name-based strategies have been exhausted.

## Acceptance Criteria
- [ ] Restructure search tiers with name as absolute priority
- [ ] Move email search to final fallback position
- [ ] Add configuration for custom tier ordering
- [ ] Maintain performance with new tier structure
- [ ] Add metrics to track which tiers succeed
- [ ] Document new search priority order
- [ ] Ensure backward compatibility

## Technical Requirements
1. Create search orchestrator: `src/search/searchOrchestrator.js`
2. Implement tier configuration: `src/search/tierConfig.js`
3. Add tier metrics: `src/search/tierMetrics.js`
4. Configuration file: `config/searchPriority.json`
5. No changes to individual search methods

## Implementation Details
```javascript
// src/search/searchOrchestrator.js
class SearchOrchestrator {
  constructor(config) {
    this.tiers = this.initializeTiers(config);
    this.metrics = new TierMetrics();
  }

  initializeTiers(config) {
    const defaultOrder = [
      'exactFullName',
      'firstLastName',
      'firstNameLastName',
      'nameWithCompany',
      'nameWithAccount',
      'firstNameCompany',
      'lastNameCompany',
      'nicknameVariations',
      'titleKeywords',
      'broadKeywords',
      'emailOnly'  // Email as absolute last resort
    ];

    return config.customOrder || defaultOrder;
  }

  async executeSearch(prospect, outreachClient, options = {}) {
    const results = {
      tiersExecuted: [],
      successfulTier: null,
      totalAttempts: 0,
      timeElapsed: 0,
      match: null
    };

    const startTime = Date.now();

    for (const tier of this.tiers) {
      if (options.skipTiers && options.skipTiers.includes(tier)) {
        continue;
      }

      results.totalAttempts++;
      results.tiersExecuted.push(tier);

      try {
        const tierResult = await this.executeTier(tier, prospect, outreachClient);
        
        if (tierResult.found) {
          results.successfulTier = tier;
          results.match = tierResult.match;
          results.timeElapsed = Date.now() - startTime;
          
          // Record metrics
          this.metrics.recordSuccess(tier, results.timeElapsed);
          
          return results;
        }
      } catch (error) {
        this.metrics.recordFailure(tier, error);
        
        if (!options.continueOnError) {
          throw error;
        }
      }
    }

    results.timeElapsed = Date.now() - startTime;
    this.metrics.recordNoMatch(results.tiersExecuted);
    
    return results;
  }

  async executeTier(tierName, prospect, outreachClient) {
    const tierStrategies = {
      exactFullName: () => this.searchExactFullName(prospect, outreachClient),
      firstLastName: () => this.searchFirstLastName(prospect, outreachClient),
      firstNameLastName: () => this.searchFirstNameLastName(prospect, outreachClient),
      nameWithCompany: () => this.searchNameWithCompany(prospect, outreachClient),
      nameWithAccount: () => this.searchNameWithAccount(prospect, outreachClient),
      firstNameCompany: () => this.searchFirstNameCompany(prospect, outreachClient),
      lastNameCompany: () => this.searchLastNameCompany(prospect, outreachClient),
      nicknameVariations: () => this.searchNicknameVariations(prospect, outreachClient),
      titleKeywords: () => this.searchTitleKeywords(prospect, outreachClient),
      broadKeywords: () => this.searchBroadKeywords(prospect, outreachClient),
      emailOnly: () => this.searchEmailOnly(prospect, outreachClient)
    };

    const strategy = tierStrategies[tierName];
    if (!strategy) {
      throw new Error(`Unknown search tier: ${tierName}`);
    }

    return await strategy();
  }

  // Individual search methods
  async searchExactFullName(prospect, outreachClient) {
    if (!prospect.firstName || !prospect.lastName) {
      return { found: false };
    }

    const params = {
      'filter[firstName]': prospect.firstName,
      'filter[lastName]': prospect.lastName,
      'page[size]': 1
    };

    const response = await outreachClient.get('/prospects', { params });
    const matches = response.data.data;

    return {
      found: matches.length === 1,
      match: matches[0] || null,
      confidence: matches.length === 1 ? 1.0 : 0
    };
  }

  async searchEmailOnly(prospect, outreachClient) {
    // Email as absolute last resort
    if (!prospect.email) {
      return { found: false };
    }

    const params = {
      'filter[emails]': prospect.email,
      'page[size]': 1
    };

    const response = await outreachClient.get('/prospects', { params });
    const matches = response.data.data;

    return {
      found: matches.length > 0,
      match: matches[0] || null,
      confidence: matches.length === 1 ? 0.7 : 0.5  // Lower confidence for email matches
    };
  }

  // ... other search methods
}

// src/search/tierMetrics.js
class TierMetrics {
  constructor() {
    this.metrics = new Map();
  }

  recordSuccess(tier, timeMs) {
    if (!this.metrics.has(tier)) {
      this.metrics.set(tier, {
        successes: 0,
        failures: 0,
        totalTime: 0,
        avgTime: 0
      });
    }

    const tierMetrics = this.metrics.get(tier);
    tierMetrics.successes++;
    tierMetrics.totalTime += timeMs;
    tierMetrics.avgTime = tierMetrics.totalTime / tierMetrics.successes;
  }

  recordFailure(tier, error) {
    if (!this.metrics.has(tier)) {
      this.metrics.set(tier, {
        successes: 0,
        failures: 0,
        totalTime: 0,
        avgTime: 0
      });
    }

    const tierMetrics = this.metrics.get(tier);
    tierMetrics.failures++;
  }

  getReport() {
    const report = {};
    
    for (const [tier, metrics] of this.metrics.entries()) {
      const successRate = metrics.successes / (metrics.successes + metrics.failures);
      report[tier] = {
        ...metrics,
        successRate: successRate.toFixed(2)
      };
    }

    return report;
  }
}

module.exports = { SearchOrchestrator, TierMetrics };
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/search/searchOrchestrator.js` - Main orchestration logic
- `src/search/tierConfig.js` - Tier configuration
- `src/search/tierMetrics.js` - Metrics collection
- `src/search/tierStrategies.js` - Individual search strategies
- `config/searchPriority.json` - Priority configuration
- `test/search/searchOrchestrator.test.js` - Unit tests
- `test/search/tierMetrics.test.js` - Metrics tests

### Modified Files:
- None - Orchestrator wraps existing functionality

## Configuration
```json
// config/searchPriority.json
{
  "searchTiers": {
    "enabled": true,
    "customOrder": null,
    "defaultOrder": [
      "exactFullName",
      "firstLastName",
      "firstNameLastName",
      "nameWithCompany",
      "nameWithAccount",
      "firstNameCompany",
      "lastNameCompany",
      "nicknameVariations",
      "titleKeywords",
      "broadKeywords",
      "emailOnly"
    ],
    "tierTimeouts": {
      "default": 5000,
      "emailOnly": 2000,
      "broadKeywords": 10000
    },
    "skipOnTimeout": false,
    "continueOnError": true
  },
  "metrics": {
    "enabled": true,
    "logLevel": "info",
    "reportInterval": 3600000
  }
}
```

## Testing Scenarios
```javascript
// test/search/searchOrchestrator.test.js
describe('SearchOrchestrator', () => {
  test('prioritizes exact name match', async () => {
    const result = await orchestrator.executeSearch({
      firstName: 'John',
      lastName: 'Smith',
      email: 'john@example.com'
    }, mockClient);
    
    expect(result.successfulTier).toBe('exactFullName');
    expect(result.tiersExecuted).toEqual(['exactFullName']);
  });

  test('uses email only as last resort', async () => {
    const result = await orchestrator.executeSearch({
      email: 'john@example.com'
    }, mockClient);
    
    expect(result.tiersExecuted).toContain('emailOnly');
    expect(result.tiersExecuted[result.tiersExecuted.length - 1]).toBe('emailOnly');
  });
});
```

## Success Metrics
- 40% reduction in email-based searches
- 25% improvement in match accuracy
- Average search completes in under 2 seconds
- Clear metrics on tier effectiveness

## Rollback Plan
- Feature flag: `USE_NEW_SEARCH_PRIORITY=false`
- Orchestrator can revert to legacy order
- No changes to underlying search methods