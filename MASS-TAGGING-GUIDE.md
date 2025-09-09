# Mass Tagging Feature Guide

## Overview

The Mass Tagging feature enables efficient management of tags across multiple prospects in Outreach. This powerful functionality allows you to:

- Apply tags to hundreds of prospects simultaneously
- Remove tags in bulk
- Search and tag prospects based on criteria
- Manage tags with preserve/replace strategies
- Preview operations before execution with dry-run mode

## Available Tools

### 1. Tag Management

#### `list_tags`
Lists all unique tags across your prospects.

**Parameters:**
- `limit` (optional): Number of prospects to scan (default: 500)
- `search` (optional): Filter tags by partial match

**Example:**
```json
{
  "tool": "list_tags",
  "parameters": {
    "limit": 1000,
    "search": "sales"
  }
}
```

#### `get_prospect_tags`
Get tags for specific prospects.

**Parameters:**
- `prospectIds` (required): Array of prospect IDs

**Example:**
```json
{
  "tool": "get_prospect_tags",
  "parameters": {
    "prospectIds": [12345, 67890, 11111]
  }
}
```

### 2. Basic Tagging Operations

#### `tag_prospects`
Add tags to multiple prospects.

**Parameters:**
- `prospectIds` (required): Array of prospect IDs
- `tags` (required): Array of tags to add
- `preserveExisting` (optional): Keep existing tags (default: true)

**Example:**
```json
{
  "tool": "tag_prospects",
  "parameters": {
    "prospectIds": [12345, 67890],
    "tags": ["qualified", "enterprise", "Q4-2024"],
    "preserveExisting": true
  }
}
```

#### `untag_prospects`
Remove specific tags from prospects.

**Parameters:**
- `prospectIds` (required): Array of prospect IDs
- `tags` (required): Array of tags to remove

**Example:**
```json
{
  "tool": "untag_prospects",
  "parameters": {
    "prospectIds": [12345, 67890],
    "tags": ["old-campaign", "unqualified"]
  }
}
```

#### `replace_prospect_tags`
Replace all tags for prospects (removes existing, adds new).

**Parameters:**
- `prospectIds` (required): Array of prospect IDs
- `tags` (required): New tags to set

**Example:**
```json
{
  "tool": "replace_prospect_tags",
  "parameters": {
    "prospectIds": [12345, 67890],
    "tags": ["reset", "new-campaign"]
  }
}
```

### 3. Bulk Operations

#### `bulk_tag_by_search`
Tag all prospects matching search criteria.

**Parameters:**
- `searchCriteria` (required): Object with search filters
  - `email`: Filter by email
  - `company`: Filter by company name
  - `title`: Filter by job title
  - `accountId`: Filter by account ID
  - `firstName`: Filter by first name
  - `lastName`: Filter by last name
- `tags` (required): Tags to apply
- `maxProspects` (optional): Maximum prospects to tag (default: 100)
- `preserveExisting` (optional): Keep existing tags (default: true)
- `dryRun` (optional): Preview without applying (default: false)

**Example:**
```json
{
  "tool": "bulk_tag_by_search",
  "parameters": {
    "searchCriteria": {
      "company": "Acme Corp",
      "title": "Director"
    },
    "tags": ["decision-maker", "acme-campaign"],
    "maxProspects": 50,
    "preserveExisting": true,
    "dryRun": true
  }
}
```

#### `bulk_tag_by_list`
Tag prospects from a provided list.

**Parameters:**
- `prospects` (required): Array of prospect identifiers
  - Can include `id`, `email`, `firstName`, `lastName`, `company`
- `tags` (required): Tags to apply
- `preserveExisting` (optional): Keep existing tags (default: true)
- `dryRun` (optional): Preview without applying (default: false)

**Example:**
```json
{
  "tool": "bulk_tag_by_list",
  "parameters": {
    "prospects": [
      {"id": 12345},
      {"email": "john.doe@example.com"},
      {"firstName": "Jane", "lastName": "Smith", "company": "TechCo"}
    ],
    "tags": ["imported", "review-needed"],
    "preserveExisting": true,
    "dryRun": false
  }
}
```

#### `bulk_untag_by_search`
Remove tags from all prospects matching criteria.

**Parameters:**
- `searchCriteria` (required): Search filters (same as bulk_tag_by_search)
- `tagsToRemove` (required): Tags to remove
- `maxProspects` (optional): Maximum prospects to process (default: 100)
- `dryRun` (optional): Preview without removing (default: false)

**Example:**
```json
{
  "tool": "bulk_untag_by_search",
  "parameters": {
    "searchCriteria": {
      "tags": ["old-campaign"],
      "company": "Acme Corp"
    },
    "tagsToRemove": ["old-campaign", "Q3-2024"],
    "maxProspects": 200,
    "dryRun": false
  }
}
```

## Use Cases

### 1. Campaign Tagging
Tag all prospects from specific companies for a targeted campaign:

```json
{
  "tool": "bulk_tag_by_search",
  "parameters": {
    "searchCriteria": {
      "company": "Fortune 500 Company"
    },
    "tags": ["enterprise-campaign-2024", "high-priority"],
    "maxProspects": 500
  }
}
```

### 2. Lead Qualification
Tag prospects based on job titles for qualification:

```json
{
  "tool": "bulk_tag_by_search",
  "parameters": {
    "searchCriteria": {
      "title": "VP"
    },
    "tags": ["decision-maker", "qualified-lead"],
    "preserveExisting": true
  }
}
```

### 3. Data Cleanup
Remove outdated campaign tags:

```json
{
  "tool": "bulk_untag_by_search",
  "parameters": {
    "searchCriteria": {
      "tags": ["Q1-2024-campaign"]
    },
    "tagsToRemove": ["Q1-2024-campaign", "expired"],
    "maxProspects": 1000
  }
}
```

### 4. Import Management
Tag newly imported prospects:

```json
{
  "tool": "bulk_tag_by_list",
  "parameters": {
    "prospects": [
      {"email": "prospect1@example.com"},
      {"email": "prospect2@example.com"},
      {"email": "prospect3@example.com"}
    ],
    "tags": ["imported-2024-09", "needs-review", "source-tradeshow"],
    "preserveExisting": false
  }
}
```

### 5. Segmentation
Create segments based on multiple criteria:

```json
{
  "tool": "bulk_tag_by_search",
  "parameters": {
    "searchCriteria": {
      "title": "Manager",
      "company": "Tech"
    },
    "tags": ["mid-market", "tech-vertical", "manager-level"],
    "maxProspects": 200,
    "dryRun": true
  }
}
```

## Best Practices

### 1. Use Dry Run Mode
Always test with `dryRun: true` first to preview what will be affected:

```json
{
  "dryRun": true
}
```

### 2. Batch Processing
The system automatically processes in batches of 10 prospects with 1-second delays to respect rate limits.

### 3. Tag Naming Conventions
Use consistent tag naming:
- Campaign tags: `campaign-name-YYYY-MM`
- Qualification tags: `qualified`, `unqualified`, `needs-review`
- Source tags: `source-website`, `source-event`, `source-import`
- Segment tags: `enterprise`, `mid-market`, `smb`

### 4. Preserve Existing Tags
Default behavior preserves existing tags. Only set `preserveExisting: false` when you want to completely reset tags.

### 5. Monitor Results
Check the response summary for success/failure counts:

```json
{
  "summary": {
    "total": 100,
    "successful": 95,
    "failed": 5,
    "tagsApplied": ["tag1", "tag2"]
  }
}
```

## Error Handling

The system handles various error scenarios:

1. **Rate Limiting**: Automatic 1-second delay between batches
2. **Invalid Prospect IDs**: Marked as failed in results
3. **Network Errors**: Returned in error response
4. **No Matches Found**: Clear message indicating no prospects matched criteria

## Performance Considerations

- **Batch Size**: 10 prospects per batch
- **Rate Limit**: 1-second delay between batches
- **Maximum Prospects**: Default 100 per operation (configurable)
- **Response Truncation**: Detailed results limited to 20 items for readability

## Integration Examples

### With Claude Desktop

```javascript
// In Claude Desktop, you can use these tools directly:

// List all tags
await callTool('list_tags', { limit: 1000 });

// Tag prospects by search
await callTool('bulk_tag_by_search', {
  searchCriteria: { company: 'Acme' },
  tags: ['new-tag'],
  dryRun: true
});

// Remove tags
await callTool('untag_prospects', {
  prospectIds: [123, 456],
  tags: ['old-tag']
});
```

### With Direct API Calls

```javascript
// Using the MCP server directly
const response = await mcpClient.callTool({
  tool: 'bulk_tag_by_search',
  parameters: {
    searchCriteria: { title: 'CEO' },
    tags: ['executive', 'high-priority'],
    maxProspects: 50
  }
});
```

## Troubleshooting

### Common Issues

1. **"No prospects found"**
   - Verify search criteria are correct
   - Check if prospects exist with those attributes
   - Try broader search terms

2. **"Failed to update prospect"**
   - Check if prospect ID is valid
   - Verify OAuth permissions include prospect write access
   - Ensure tags don't exceed Outreach limits

3. **"Rate limit exceeded"**
   - Reduce batch size
   - Increase delay between operations
   - Use smaller maxProspects value

### Debug Mode

Enable verbose logging by checking response details:

```json
{
  "results": [
    {
      "prospectId": 12345,
      "status": "success",
      "tags": ["tag1", "tag2"],
      "previousTags": ["old-tag"],
      "addedTags": ["tag1", "tag2"]
    },
    {
      "prospectId": 67890,
      "status": "error",
      "error": "Prospect not found"
    }
  ]
}
```

## Limitations

1. **Tag Format**: Tags must be strings without special characters
2. **Batch Size**: Maximum 10 prospects per batch for optimal performance
3. **Search Results**: Limited by Outreach API pagination
4. **Tag Count**: Subject to Outreach's maximum tags per prospect limit

## Support

For issues or questions about the mass tagging feature:

1. Check the error messages in the response
2. Verify OAuth credentials and permissions
3. Test with smaller batches first
4. Use dry-run mode to preview operations

---

**Version**: 1.0.0  
**Last Updated**: September 2025  
**Compatibility**: Outreach API v2