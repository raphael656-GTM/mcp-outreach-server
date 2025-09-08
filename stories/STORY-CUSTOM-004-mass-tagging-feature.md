# Story: Mass Tagging Feature for Bulk Prospect Operations

## Story ID: STORY-CUSTOM-004
## Priority: HIGH
## Estimated Hours: 10
## Category: New Feature
## Workspace: workspace-mass-tagging

## User Story
As a sales operations specialist,
I want to tag multiple prospects at once based on search criteria or a list,
So that I can efficiently organize and categorize large numbers of prospects for campaigns.

## Background
Currently, only single prospect tagging is available. Sales teams need to tag hundreds of prospects at once for segmentation, campaign assignment, and lead scoring.

## Acceptance Criteria
- [ ] Create bulk tagging endpoint that accepts multiple prospect IDs
- [ ] Support tagging by search criteria (tag all matching prospects)
- [ ] Add tag management operations (add, remove, replace)
- [ ] Implement batching for large operations (100+ prospects)
- [ ] Add progress tracking for long-running operations
- [ ] Include rollback capability for failed operations
- [ ] Provide detailed operation reports
- [ ] Add comprehensive error handling

## Technical Requirements
1. Create mass tagging module: `src/tagging/massTagOperations.js`
2. Implement batch processor: `src/tagging/batchProcessor.js`
3. Add progress tracker: `src/tagging/progressTracker.js`
4. Create tag manager: `src/tagging/tagManager.js`
5. Configuration: `config/massTagging.json`
6. New MCP tools for mass tagging operations

## Implementation Details
```javascript
// src/tagging/massTagOperations.js
class MassTagOperations {
  constructor(outreachClient, config = {}) {
    this.client = outreachClient;
    this.batchSize = config.batchSize || 50;
    this.maxConcurrent = config.maxConcurrent || 3;
    this.progressTracker = new ProgressTracker();
  }

  async bulkTagProspects(options) {
    const {
      prospectIds,
      searchCriteria,
      tags,
      operation = 'add', // add, remove, replace
      dryRun = false
    } = options;

    // Validate inputs
    if (!prospectIds && !searchCriteria) {
      throw new Error('Either prospectIds or searchCriteria must be provided');
    }

    if (!tags || tags.length === 0) {
      throw new Error('At least one tag must be provided');
    }

    // Get prospect IDs from search if needed
    let targetIds = prospectIds;
    if (searchCriteria && !prospectIds) {
      targetIds = await this.getProspectIdsBySearch(searchCriteria);
    }

    // Initialize progress tracking
    const operationId = this.progressTracker.createOperation({
      type: 'bulk_tag',
      totalItems: targetIds.length,
      operation,
      tags,
      dryRun
    });

    // If dry run, return preview
    if (dryRun) {
      return {
        operationId,
        preview: {
          totalProspects: targetIds.length,
          operation,
          tags,
          estimatedTime: this.estimateOperationTime(targetIds.length)
        }
      };
    }

    // Execute in batches
    const results = await this.processBatches(
      targetIds,
      tags,
      operation,
      operationId
    );

    return {
      operationId,
      summary: this.generateSummary(results),
      details: results
    };
  }

  async processBatches(prospectIds, tags, operation, operationId) {
    const batches = this.createBatches(prospectIds);
    const results = [];
    const errors = [];

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const batchResults = await this.processBatch(
        batch,
        tags,
        operation,
        operationId,
        i
      );

      results.push(...batchResults.successful);
      errors.push(...batchResults.failed);

      // Update progress
      this.progressTracker.updateProgress(operationId, {
        processed: results.length + errors.length,
        successful: results.length,
        failed: errors.length
      });
    }

    return { successful: results, failed: errors };
  }

  async processBatch(prospectIds, tags, operation, operationId, batchIndex) {
    const successful = [];
    const failed = [];

    // Process prospects in parallel within batch
    const promises = prospectIds.map(async (prospectId) => {
      try {
        const result = await this.tagSingleProspect(
          prospectId,
          tags,
          operation
        );
        successful.push({
          prospectId,
          result,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        failed.push({
          prospectId,
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    });

    await Promise.all(promises);

    return { successful, failed };
  }

  async tagSingleProspect(prospectId, tags, operation) {
    // Get current prospect
    const prospect = await this.client.get(`/prospects/${prospectId}`);
    const currentTags = prospect.data.data.attributes.tags || [];

    let newTags;
    switch (operation) {
      case 'add':
        newTags = [...new Set([...currentTags, ...tags])];
        break;
      case 'remove':
        newTags = currentTags.filter(tag => !tags.includes(tag));
        break;
      case 'replace':
        newTags = tags;
        break;
      default:
        throw new Error(`Invalid operation: ${operation}`);
    }

    // Update prospect
    return await this.client.patch(`/prospects/${prospectId}`, {
      data: {
        type: 'prospect',
        id: prospectId,
        attributes: {
          tags: newTags
        }
      }
    });
  }

  async getProspectIdsBySearch(criteria) {
    const prospects = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const response = await this.client.get('/prospects', {
        params: {
          ...criteria,
          'page[size]': 100,
          'page[number]': page
        }
      });

      prospects.push(...response.data.data.map(p => p.id));

      hasMore = response.data.links && response.data.links.next;
      page++;

      // Safety limit
      if (prospects.length > 10000) {
        console.warn('Reached maximum prospect limit of 10,000');
        break;
      }
    }

    return prospects;
  }

  createBatches(items) {
    const batches = [];
    for (let i = 0; i < items.length; i += this.batchSize) {
      batches.push(items.slice(i, i + this.batchSize));
    }
    return batches;
  }

  generateSummary(results) {
    return {
      totalProcessed: results.successful.length + results.failed.length,
      successful: results.successful.length,
      failed: results.failed.length,
      successRate: (results.successful.length / (results.successful.length + results.failed.length) * 100).toFixed(2) + '%',
      completedAt: new Date().toISOString()
    };
  }

  estimateOperationTime(count) {
    const timePerProspect = 200; // ms
    const totalMs = count * timePerProspect;
    return {
      seconds: Math.ceil(totalMs / 1000),
      formatted: this.formatTime(totalMs)
    };
  }

  formatTime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}

// src/tagging/tagManager.js
class TagManager {
  constructor() {
    this.tagRules = new Map();
    this.tagHierarchy = new Map();
  }

  async suggestTags(prospect) {
    const suggestions = [];

    // Industry-based tags
    if (prospect.company) {
      const industry = await this.detectIndustry(prospect.company);
      if (industry) {
        suggestions.push(`industry-${industry}`);
      }
    }

    // Title-based tags
    if (prospect.title) {
      const level = this.detectSeniorityLevel(prospect.title);
      if (level) {
        suggestions.push(`level-${level}`);
      }

      const department = this.detectDepartment(prospect.title);
      if (department) {
        suggestions.push(`dept-${department}`);
      }
    }

    // Location-based tags
    if (prospect.location) {
      const region = this.detectRegion(prospect.location);
      if (region) {
        suggestions.push(`region-${region}`);
      }
    }

    return suggestions;
  }

  detectSeniorityLevel(title) {
    const levels = {
      'c-level': /\b(CEO|CFO|CTO|COO|CMO|CIO|CISO|CPO|CRO)\b/i,
      'vp': /\b(VP|Vice President)\b/i,
      'director': /\b(Director)\b/i,
      'manager': /\b(Manager|Lead)\b/i,
      'senior': /\b(Senior|Sr\.?)\b/i,
      'junior': /\b(Junior|Jr\.?|Associate)\b/i
    };

    for (const [level, pattern] of Object.entries(levels)) {
      if (pattern.test(title)) {
        return level;
      }
    }

    return null;
  }

  detectDepartment(title) {
    const departments = {
      'sales': /\b(Sales|Account|Business Development|BD)\b/i,
      'marketing': /\b(Marketing|Growth|Demand|Campaign)\b/i,
      'engineering': /\b(Engineer|Developer|Architect|DevOps)\b/i,
      'product': /\b(Product|PM|PO)\b/i,
      'hr': /\b(HR|Human Resources|People|Talent)\b/i,
      'finance': /\b(Finance|Accounting|Controller)\b/i
    };

    for (const [dept, pattern] of Object.entries(departments)) {
      if (pattern.test(title)) {
        return dept;
      }
    }

    return null;
  }
}

module.exports = { MassTagOperations, TagManager };
```

## Files to Create/Modify
### New Files (No Conflicts):
- `src/tagging/massTagOperations.js` - Core mass tagging logic
- `src/tagging/batchProcessor.js` - Batch processing
- `src/tagging/progressTracker.js` - Progress tracking
- `src/tagging/tagManager.js` - Tag management utilities
- `src/tagging/tagRules.js` - Auto-tagging rules
- `config/massTagging.json` - Configuration
- `test/tagging/massTagOperations.test.js` - Unit tests

### Modified Files:
- None - New isolated feature module

## New MCP Tools
```javascript
// New tools to add
{
  name: 'bulk_tag_prospects',
  description: 'Add, remove, or replace tags for multiple prospects',
  inputSchema: {
    type: 'object',
    properties: {
      prospectIds: {
        type: 'array',
        items: { type: 'string' }
      },
      searchCriteria: {
        type: 'object'
      },
      tags: {
        type: 'array',
        items: { type: 'string' }
      },
      operation: {
        type: 'string',
        enum: ['add', 'remove', 'replace']
      }
    }
  }
}
```

## Testing Scenarios
```javascript
describe('MassTagOperations', () => {
  test('tags multiple prospects by IDs', async () => {
    const result = await massTag.bulkTagProspects({
      prospectIds: ['1', '2', '3'],
      tags: ['campaign-q4', 'high-priority'],
      operation: 'add'
    });
    
    expect(result.summary.successful).toBe(3);
  });

  test('tags prospects by search criteria', async () => {
    const result = await massTag.bulkTagProspects({
      searchCriteria: { company: 'Acme Corp' },
      tags: ['acme-account'],
      operation: 'add'
    });
    
    expect(result.summary.totalProcessed).toBeGreaterThan(0);
  });
});
```

## Success Metrics
- Process 1000 prospects in under 5 minutes
- 99% success rate for tagging operations
- Support for 50+ concurrent operations
- Automatic retry for failed operations

## Rollback Plan
- All operations logged for reversal
- Undo operation available within 24 hours
- Feature flag: `ENABLE_MASS_TAGGING=false`