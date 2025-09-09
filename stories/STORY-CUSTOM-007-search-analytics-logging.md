# Story: Search Analytics and Logging System

## Story ID: STORY-CUSTOM-007
## Priority: LOW
## Estimated Hours: 4
## Category: Observability
## Workspace: workspace-search-analytics

## User Story
As a sales operations analyst,
I want to track search patterns and success rates,
So that I can optimize search strategies and identify data quality issues.

## Background
Currently, there's no visibility into which search strategies work best, what patterns fail most often, or how to improve search effectiveness. Analytics will provide insights for continuous improvement.

## Acceptance Criteria
- [ ] Log all search attempts with detailed metadata
- [ ] Track success rates by search strategy
- [ ] Identify common failure patterns
- [ ] Generate search performance reports
- [ ] Create search pattern recommendations
- [ ] Export analytics data for external analysis
- [ ] Implement privacy-compliant logging
- [ ] Add real-time search metrics dashboard

## Technical Requirements
1. Create analytics engine: `src/analytics/searchAnalytics.js`
2. Implement event logger: `src/analytics/eventLogger.js`
3. Add pattern analyzer: `src/analytics/patternAnalyzer.js`
4. Create report generator: `src/analytics/reportGenerator.js`
5. Configuration: `config/analyticsConfig.json`
6. No modifications to existing search code

## Implementation Details
```javascript
// src/analytics/searchAnalytics.js
class SearchAnalytics {
  constructor(config = {}) {
    this.eventLogger = new EventLogger(config.logger);
    this.patternAnalyzer = new PatternAnalyzer();
    this.metricsStore = new MetricsStore(config.storage);
    this.privacyMode = config.privacyMode || 'standard';
    this.buffer = [];
    this.flushInterval = config.flushInterval || 10000;
    
    this.startAutoFlush();
  }

  trackSearch(searchData) {
    const event = this.createSearchEvent(searchData);
    
    // Apply privacy filters
    const sanitized = this.sanitizeEvent(event);
    
    // Add to buffer
    this.buffer.push(sanitized);
    
    // Flush if buffer is full
    if (this.buffer.length >= 100) {
      this.flush();
    }
    
    // Real-time analysis
    this.patternAnalyzer.analyze(sanitized);
    
    return event.id;
  }

  createSearchEvent(data) {
    return {
      id: this.generateEventId(),
      timestamp: new Date().toISOString(),
      type: 'search',
      searchType: data.searchType || 'single',
      input: {
        hasFirstName: !!data.firstName,
        hasLastName: !!data.lastName,
        hasEmail: !!data.email,
        hasCompany: !!data.company,
        nameLength: (data.firstName + ' ' + data.lastName).length,
        hasSuffix: this.detectSuffix(data.lastName)
      },
      strategy: data.strategy,
      result: {
        status: data.status,
        confidence: data.confidence,
        matchFound: data.matchFound,
        candidateCount: data.candidates?.length || 0,
        timeMs: data.duration
      },
      metadata: {
        userId: data.userId,
        sessionId: data.sessionId,
        apiVersion: data.apiVersion
      }
    };
  }

  sanitizeEvent(event) {
    if (this.privacyMode === 'strict') {
      // Remove all PII
      delete event.input.nameLength;
      delete event.metadata.userId;
      
      // Hash sensitive data
      if (event.metadata.sessionId) {
        event.metadata.sessionId = this.hash(event.metadata.sessionId);
      }
    }
    
    return event;
  }

  detectSuffix(name) {
    if (!name) return false;
    const suffixes = ['MD', 'PhD', 'MBA', 'JD', 'CPA', 'Jr', 'Sr', 'III'];
    return suffixes.some(suffix => 
      name.toUpperCase().includes(suffix)
    );
  }

  generateEventId() {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  hash(value) {
    // Simple hash for demo - use proper hashing in production
    let hash = 0;
    for (let i = 0; i < value.length; i++) {
      const char = value.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  flush() {
    if (this.buffer.length === 0) return;
    
    // Store events
    this.metricsStore.storeBatch(this.buffer);
    
    // Clear buffer
    this.buffer = [];
  }

  startAutoFlush() {
    setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  getMetrics(timeRange = '1h') {
    const events = this.metricsStore.getEvents(timeRange);
    
    return {
      summary: this.calculateSummary(events),
      strategyPerformance: this.analyzeStrategies(events),
      failurePatterns: this.identifyFailurePatterns(events),
      recommendations: this.generateRecommendations(events)
    };
  }

  calculateSummary(events) {
    const total = events.length;
    const successful = events.filter(e => e.result.matchFound).length;
    const avgTime = events.reduce((sum, e) => sum + e.result.timeMs, 0) / total;
    
    return {
      totalSearches: total,
      successfulSearches: successful,
      successRate: (successful / total * 100).toFixed(2) + '%',
      averageTimeMs: Math.round(avgTime),
      uniqueUsers: new Set(events.map(e => e.metadata.userId)).size
    };
  }

  analyzeStrategies(events) {
    const strategies = {};
    
    for (const event of events) {
      const strategy = event.strategy;
      if (!strategies[strategy]) {
        strategies[strategy] = {
          count: 0,
          successful: 0,
          totalTime: 0,
          avgConfidence: 0
        };
      }
      
      strategies[strategy].count++;
      if (event.result.matchFound) {
        strategies[strategy].successful++;
      }
      strategies[strategy].totalTime += event.result.timeMs;
      strategies[strategy].avgConfidence += event.result.confidence;
    }
    
    // Calculate averages
    for (const strategy in strategies) {
      const stats = strategies[strategy];
      stats.successRate = (stats.successful / stats.count * 100).toFixed(2) + '%';
      stats.avgTime = Math.round(stats.totalTime / stats.count);
      stats.avgConfidence = (stats.avgConfidence / stats.count).toFixed(2);
    }
    
    return strategies;
  }

  identifyFailurePatterns(events) {
    const failures = events.filter(e => !e.result.matchFound);
    const patterns = {
      missingSuffixFilter: 0,
      emailOnly: 0,
      noCompanyMatch: 0,
      ambiguousName: 0,
      dataQualityIssue: 0
    };
    
    for (const failure of failures) {
      if (failure.input.hasSuffix) {
        patterns.missingSuffixFilter++;
      }
      if (failure.input.hasEmail && !failure.input.hasFirstName) {
        patterns.emailOnly++;
      }
      if (failure.input.hasCompany && failure.result.candidateCount === 0) {
        patterns.noCompanyMatch++;
      }
      if (failure.result.candidateCount > 5) {
        patterns.ambiguousName++;
      }
      if (!failure.input.hasFirstName || !failure.input.hasLastName) {
        patterns.dataQualityIssue++;
      }
    }
    
    return patterns;
  }

  generateRecommendations(events) {
    const recommendations = [];
    const patterns = this.identifyFailurePatterns(events);
    
    if (patterns.missingSuffixFilter > events.length * 0.1) {
      recommendations.push({
        priority: 'high',
        issue: 'Suffix filtering needed',
        description: 'Many searches fail due to professional suffixes in names',
        action: 'Implement STORY-CUSTOM-001 (Title Suffix Filtering)'
      });
    }
    
    if (patterns.ambiguousName > events.length * 0.15) {
      recommendations.push({
        priority: 'high',
        issue: 'Name ambiguity',
        description: 'Too many candidates returned for common names',
        action: 'Implement STORY-CUSTOM-002 (Fuzzy Name Matching) for better ranking'
      });
    }
    
    if (patterns.emailOnly > events.length * 0.2) {
      recommendations.push({
        priority: 'medium',
        issue: 'Over-reliance on email search',
        description: 'Many searches use email as primary identifier',
        action: 'Implement STORY-CUSTOM-003 (Search Priority Restructure)'
      });
    }
    
    return recommendations;
  }
}

// src/analytics/patternAnalyzer.js
class PatternAnalyzer {
  constructor() {
    this.patterns = new Map();
    this.sequences = [];
    this.anomalies = [];
  }

  analyze(event) {
    // Track search patterns
    this.trackPattern(event);
    
    // Detect anomalies
    this.detectAnomalies(event);
    
    // Track sequences
    this.trackSequence(event);
  }

  trackPattern(event) {
    const key = this.getPatternKey(event);
    
    if (!this.patterns.has(key)) {
      this.patterns.set(key, {
        count: 0,
        successCount: 0,
        avgTime: 0,
        lastSeen: null
      });
    }
    
    const pattern = this.patterns.get(key);
    pattern.count++;
    if (event.result.matchFound) {
      pattern.successCount++;
    }
    pattern.avgTime = (pattern.avgTime * (pattern.count - 1) + event.result.timeMs) / pattern.count;
    pattern.lastSeen = event.timestamp;
  }

  getPatternKey(event) {
    const input = event.input;
    return `${input.hasFirstName}-${input.hasLastName}-${input.hasEmail}-${input.hasCompany}`;
  }

  detectAnomalies(event) {
    // Detect unusually slow searches
    if (event.result.timeMs > 5000) {
      this.anomalies.push({
        type: 'slow_search',
        event: event,
        threshold: 5000
      });
    }
    
    // Detect low confidence matches
    if (event.result.matchFound && event.result.confidence < 0.5) {
      this.anomalies.push({
        type: 'low_confidence_match',
        event: event,
        threshold: 0.5
      });
    }
  }

  trackSequence(event) {
    // Track sequences of searches (potential bulk operations)
    const lastSequence = this.sequences[this.sequences.length - 1];
    
    if (lastSequence && 
        Date.now() - Date.parse(lastSequence.endTime) < 1000) {
      // Part of existing sequence
      lastSequence.events.push(event);
      lastSequence.endTime = event.timestamp;
    } else {
      // New sequence
      this.sequences.push({
        startTime: event.timestamp,
        endTime: event.timestamp,
        events: [event]
      });
    }
    
    // Detect bulk operation patterns
    if (lastSequence && lastSequence.events.length > 10) {
      this.detectBulkPattern(lastSequence);
    }
  }

  detectBulkPattern(sequence) {
    const events = sequence.events;
    const avgTime = events.reduce((sum, e) => sum + e.result.timeMs, 0) / events.length;
    
    if (avgTime > 1000) {
      console.log('Bulk operation detected that could benefit from optimization');
      console.log(`Average time: ${avgTime}ms for ${events.length} searches`);
    }
  }

  getInsights() {
    const topPatterns = Array.from(this.patterns.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([key, data]) => ({
        pattern: key,
        ...data,
        successRate: (data.successCount / data.count * 100).toFixed(2) + '%'
      }));
    
    return {
      topPatterns,
      recentAnomalies: this.anomalies.slice(-10),
      bulkOperations: this.sequences.filter(s => s.events.length > 10).length
    };
  }
}

module.exports = { SearchAnalytics, PatternAnalyzer };
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/analytics/searchAnalytics.js` - Main analytics engine
- `src/analytics/eventLogger.js` - Event logging
- `src/analytics/patternAnalyzer.js` - Pattern analysis
- `src/analytics/reportGenerator.js` - Report generation
- `src/analytics/metricsStore.js` - Metrics storage
- `config/analyticsConfig.json` - Configuration
- `test/analytics/searchAnalytics.test.js` - Unit tests

### Modified Files:
- None - Analytics layer observes without modifying

## Configuration
```json
// config/analyticsConfig.json
{
  "enabled": true,
  "privacyMode": "standard",
  "storage": {
    "type": "memory",
    "maxEvents": 10000,
    "retentionHours": 24
  },
  "reporting": {
    "autoGenerate": true,
    "interval": 3600000,
    "exportFormat": "json"
  },
  "alerts": {
    "enabled": true,
    "lowSuccessRateThreshold": 0.5,
    "highLatencyThreshold": 5000
  }
}
```

## Testing Scenarios
```javascript
describe('SearchAnalytics', () => {
  test('tracks search events', () => {
    const analytics = new SearchAnalytics();
    
    const eventId = analytics.trackSearch({
      firstName: 'John',
      lastName: 'Smith',
      strategy: 'exact_match',
      status: 'found',
      matchFound: true,
      confidence: 0.95,
      duration: 150
    });
    
    expect(eventId).toBeDefined();
    expect(analytics.buffer).toHaveLength(1);
  });

  test('generates insights', () => {
    const analytics = new SearchAnalytics();
    
    // Track multiple searches
    for (let i = 0; i < 100; i++) {
      analytics.trackSearch({
        firstName: 'Test',
        lastName: i % 10 === 0 ? 'User MD' : 'User',
        strategy: 'exact_match',
        matchFound: i % 10 !== 0,
        duration: 100 + i
      });
    }
    
    const metrics = analytics.getMetrics();
    
    expect(metrics.summary.totalSearches).toBe(100);
    expect(metrics.recommendations).toContainEqual(
      expect.objectContaining({
        issue: 'Suffix filtering needed'
      })
    );
  });
});
```

## Success Metrics
- Track 100% of search operations
- Generate actionable insights within 1 hour
- Identify top 3 failure patterns
- Reduce failed searches by 20% using insights

## Rollback Plan
- Feature flag: `ENABLE_SEARCH_ANALYTICS=false`
- Analytics can be disabled without affecting search
- Data can be exported before shutdown