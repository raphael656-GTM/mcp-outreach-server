import NameProcessor from './nameProcessor.js';

class SearchPreprocessor {
  constructor() {
    this.nameProcessor = new NameProcessor();
    // Check environment variable to enable/disable feature
    this.enabled = process.env.ENABLE_NAME_SUFFIX_FILTER !== 'false';
    
    if (!this.enabled) {
      console.log('[SearchPreprocessor] Name suffix filtering is DISABLED');
    } else {
      console.log('[SearchPreprocessor] Name suffix filtering is ENABLED');
    }
  }

  preprocessSearchInput(input) {
    if (!this.enabled || !input) return input;

    // Handle different input formats
    
    // String input (single name)
    if (typeof input === 'string') {
      return this.nameProcessor.cleanName(input);
    }

    // Object input (prospect data)
    if (typeof input === 'object' && !Array.isArray(input)) {
      return this.nameProcessor.cleanProspectData(input);
    }

    // Array input (bulk prospects)
    if (Array.isArray(input)) {
      return this.nameProcessor.cleanBulkProspects(input);
    }

    return input;
  }

  preprocessBulkSearch(prospects) {
    if (!this.enabled || !Array.isArray(prospects)) return prospects;
    
    console.log(`[SearchPreprocessor] Processing ${prospects.length} prospects for suffix removal`);
    const processed = this.nameProcessor.cleanBulkProspects(prospects);
    
    const stats = this.nameProcessor.getStats();
    console.log(`[SearchPreprocessor] Suffix removal stats: ${stats.removed}/${stats.total} names cleaned (${stats.removalRate})`);
    
    return processed;
  }

  preprocessSingleProspect(prospect) {
    if (!this.enabled || !prospect) return prospect;
    return this.nameProcessor.cleanProspectData(prospect);
  }

  // Method to check if a name contains suffixes (for logging/debugging)
  checkForSuffixes(name) {
    return this.nameProcessor.containsSuffix(name);
  }

  // Method to extract suffixes from a name (for logging/debugging)
  extractSuffixes(name) {
    return this.nameProcessor.extractSuffixes(name);
  }

  getProcessingStats() {
    return this.nameProcessor.getStats();
  }

  resetStats() {
    this.nameProcessor.resetStats();
  }

  // Enable or disable the preprocessor
  setEnabled(enabled) {
    this.enabled = enabled;
    console.log(`[SearchPreprocessor] Name suffix filtering is now ${enabled ? 'ENABLED' : 'DISABLED'}`);
  }

  isEnabled() {
    return this.enabled;
  }
}

// Create and export singleton instance
const searchPreprocessor = new SearchPreprocessor();

export default searchPreprocessor;