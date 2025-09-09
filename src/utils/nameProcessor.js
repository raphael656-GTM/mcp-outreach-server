import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class NameProcessor {
  constructor(config = null) {
    // Load config or use defaults
    this.config = config || this.loadConfig();
    this.suffixPattern = this.buildSuffixPattern();
    this.removalStats = { total: 0, removed: 0 };
  }

  loadConfig() {
    try {
      const configPath = path.join(__dirname, '../../config/titleSuffixes.json');
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (error) {
      // Fallback to inline defaults if config file doesn't exist
      console.warn('[NameProcessor] Config file not found, using defaults');
      return {
        suffixes: [
          "MD", "M.D", "PhD", "Ph.D", "MBA", "M.B.A",
          "CPA", "C.P.A", "JD", "J.D", "PE", "P.E",
          "RN", "R.N", "DDS", "D.D.S", "Jr", "Sr",
          "II", "III", "IV", "V", "Esq"
        ],
        enabled: true,
        caseSensitive: false,
        logRemovals: false,
        preserveOriginal: true
      };
    }
  }

  buildSuffixPattern() {
    if (!this.config.suffixes || this.config.suffixes.length === 0) {
      return null;
    }
    
    // Escape special regex characters in suffixes
    const escapedSuffixes = this.config.suffixes.map(s => 
      s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    );
    
    // Create pattern that matches suffixes with various delimiters
    const pattern = `[,\\s-]+(${escapedSuffixes.join('|')})\\.?(?:\\s*[,\\s-]+(?:${escapedSuffixes.join('|')})\\.?)*$`;
    const flags = this.config.caseSensitive ? 'g' : 'gi';
    
    return new RegExp(pattern, flags);
  }

  cleanProspectName(fullName) {
    if (!this.config.enabled || !fullName || typeof fullName !== 'string' || !this.suffixPattern) {
      return { 
        original: fullName, 
        cleaned: fullName, 
        suffixesRemoved: false 
      };
    }

    const original = fullName;
    let cleaned = fullName;

    // Remove suffixes
    const beforeLength = cleaned.length;
    cleaned = cleaned.replace(this.suffixPattern, '');
    const suffixesRemoved = beforeLength !== cleaned.length;

    // Clean up any trailing punctuation left behind
    cleaned = cleaned.replace(/[,\s-]+$/, '');
    
    // Clean up extra whitespace
    cleaned = cleaned.trim().replace(/\s+/g, ' ');

    // Update statistics
    this.removalStats.total++;
    if (suffixesRemoved) {
      this.removalStats.removed++;
      if (this.config.logRemovals) {
        console.log(`[NameProcessor] Removed suffix from: "${original}" -> "${cleaned}"`);
      }
    }

    return { 
      original, 
      cleaned, 
      suffixesRemoved 
    };
  }

  cleanName(name) {
    if (!name) return name;
    const result = this.cleanProspectName(name);
    return result.cleaned;
  }

  cleanProspectData(prospect) {
    if (!prospect || typeof prospect !== 'object') return prospect;
    
    const cleaned = { ...prospect };
    
    // Clean firstName if present
    if (prospect.firstName) {
      const firstNameResult = this.cleanProspectName(prospect.firstName);
      cleaned.firstName = firstNameResult.cleaned;
      if (this.config.preserveOriginal && firstNameResult.suffixesRemoved) {
        cleaned.originalFirstName = firstNameResult.original;
      }
    }
    
    // Clean lastName if present
    if (prospect.lastName) {
      const lastNameResult = this.cleanProspectName(prospect.lastName);
      cleaned.lastName = lastNameResult.cleaned;
      if (this.config.preserveOriginal && lastNameResult.suffixesRemoved) {
        cleaned.originalLastName = lastNameResult.original;
      }
    }
    
    // Clean fullName if present
    if (prospect.fullName) {
      const fullNameResult = this.cleanProspectName(prospect.fullName);
      cleaned.fullName = fullNameResult.cleaned;
      if (this.config.preserveOriginal && fullNameResult.suffixesRemoved) {
        cleaned.originalFullName = fullNameResult.original;
      }
    }
    
    // Clean name if present (some systems use 'name' instead of fullName)
    if (prospect.name) {
      const nameResult = this.cleanProspectName(prospect.name);
      cleaned.name = nameResult.cleaned;
      if (this.config.preserveOriginal && nameResult.suffixesRemoved) {
        cleaned.originalName = nameResult.original;
      }
    }
    
    return cleaned;
  }

  cleanBulkProspects(prospects) {
    if (!Array.isArray(prospects)) return prospects;
    return prospects.map(p => {
      // Handle string items in the array
      if (typeof p === 'string') {
        return this.cleanName(p);
      }
      // Handle object items
      return this.cleanProspectData(p);
    });
  }

  getStats() {
    return {
      total: this.removalStats.total,
      removed: this.removalStats.removed,
      removalRate: this.removalStats.total > 0 
        ? (this.removalStats.removed / this.removalStats.total * 100).toFixed(2) + '%'
        : '0%'
    };
  }

  resetStats() {
    this.removalStats = { total: 0, removed: 0 };
  }

  // Utility method to check if a string contains a suffix
  containsSuffix(name) {
    if (!name || typeof name !== 'string' || !this.suffixPattern) return false;
    // Create a fresh regex to avoid issues with lastIndex
    const pattern = new RegExp(this.suffixPattern.source, this.suffixPattern.flags);
    return pattern.test(name);
  }

  // Get list of suffixes found in a name
  extractSuffixes(name) {
    if (!name || !this.suffixPattern) return [];
    
    const suffixes = [];
    const match = name.match(this.suffixPattern);
    
    if (match) {
      // Extract individual suffixes from the match
      this.config.suffixes.forEach(suffix => {
        const suffixRegex = new RegExp(`\\b${suffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (suffixRegex.test(match[0])) {
          suffixes.push(suffix);
        }
      });
    }
    
    return suffixes;
  }
}

export default NameProcessor;