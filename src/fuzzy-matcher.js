import stringSimilarity from 'string-similarity';
import { doubleMetaphone } from 'double-metaphone';

export class FuzzyMatcher {
  constructor() {
    // Common nickname mappings
    this.nicknames = {
      'robert': ['bob', 'rob', 'robbie', 'bobby'],
      'bob': ['robert', 'rob', 'robbie', 'bobby'],
      'william': ['will', 'bill', 'billy', 'willy'],
      'bill': ['william', 'will', 'billy', 'willy'],
      'james': ['jim', 'jimmy', 'jamie'],
      'jim': ['james', 'jimmy', 'jamie'],
      'michael': ['mike', 'mikey', 'mick'],
      'mike': ['michael', 'mikey', 'mick'],
      'richard': ['rick', 'dick', 'ricky', 'rich'],
      'rick': ['richard', 'dick', 'ricky', 'rich'],
      'thomas': ['tom', 'tommy'],
      'tom': ['thomas', 'tommy'],
      'charles': ['charlie', 'chuck', 'chas'],
      'charlie': ['charles', 'chuck', 'chas'],
      'christopher': ['chris', 'kit'],
      'chris': ['christopher', 'kit'],
      'daniel': ['dan', 'danny'],
      'dan': ['daniel', 'danny'],
      'matthew': ['matt', 'matty'],
      'matt': ['matthew', 'matty'],
      'andrew': ['andy', 'drew'],
      'andy': ['andrew', 'drew'],
      'edward': ['ed', 'eddie', 'ted'],
      'ed': ['edward', 'eddie', 'ted'],
      'joseph': ['joe', 'joey'],
      'joe': ['joseph', 'joey'],
      'benjamin': ['ben', 'benny'],
      'ben': ['benjamin', 'benny'],
      'alexander': ['alex', 'al'],
      'alex': ['alexander', 'al'],
      'elizabeth': ['liz', 'beth', 'betsy', 'betty', 'eliza'],
      'liz': ['elizabeth', 'beth', 'betsy', 'betty', 'eliza'],
      'margaret': ['maggie', 'meg', 'peggy', 'marge'],
      'maggie': ['margaret', 'meg', 'peggy', 'marge'],
      'jennifer': ['jen', 'jenny'],
      'jen': ['jennifer', 'jenny'],
      'jessica': ['jess', 'jessie'],
      'jess': ['jessica', 'jessie'],
      'katherine': ['kate', 'katie', 'kathy', 'kat'],
      'kate': ['katherine', 'katie', 'kathy', 'kat'],
      'patricia': ['pat', 'patty', 'trish'],
      'pat': ['patricia', 'patty', 'trish'],
      'susan': ['sue', 'susie'],
      'sue': ['susan', 'susie'],
      'nicholas': ['nick', 'nicky'],
      'nick': ['nicholas', 'nicky'],
      'jonathan': ['jon', 'johnny'],
      'jon': ['jonathan', 'johnny'],
      'david': ['dave', 'davey'],
      'dave': ['david', 'davey'],
      'samuel': ['sam', 'sammy'],
      'sam': ['samuel', 'sammy'],
      'timothy': ['tim', 'timmy'],
      'tim': ['timothy', 'timmy'],
      'stephen': ['steve', 'stevie'],
      'steve': ['stephen', 'stevie'],
      'anthony': ['tony', 'ant'],
      'tony': ['anthony', 'ant'],
      'gregory': ['greg', 'gregg'],
      'greg': ['gregory', 'gregg'],
      'gerald': ['jerry', 'gerry'],
      'jerry': ['gerald', 'gerry'],
      'raymond': ['ray'],
      'ray': ['raymond'],
      'lawrence': ['larry', 'laurie'],
      'larry': ['lawrence', 'laurie'],
      'kenneth': ['ken', 'kenny'],
      'ken': ['kenneth', 'kenny'],
      'ronald': ['ron', 'ronnie'],
      'ron': ['ronald', 'ronnie'],
      'francis': ['frank', 'fran'],
      'frank': ['francis', 'fran'],
      'albert': ['al', 'bert'],
      'al': ['albert', 'alexander'],
      'philip': ['phil'],
      'phil': ['philip'],
      'eugene': ['gene'],
      'gene': ['eugene'],
      'harold': ['harry', 'hal'],
      'harry': ['harold', 'hal'],
      'walter': ['walt', 'wally'],
      'walt': ['walter', 'wally'],
      'arthur': ['art', 'artie'],
      'art': ['arthur', 'artie'],
      'frederick': ['fred', 'freddy'],
      'fred': ['frederick', 'freddy'],
      'jacob': ['jake', 'jack'],
      'jake': ['jacob', 'jack'],
      'jackson': ['jack'],
      'jack': ['jacob', 'jackson', 'john'],
      'john': ['jack', 'johnny'],
      'johnny': ['john', 'jonathan']
    };
  }

  /**
   * Normalize a name for comparison
   * @param {string} name - The name to normalize
   * @returns {string} - Normalized name
   */
  normalizeName(name) {
    if (!name) return '';
    
    // Remove titles
    const titles = ['mr', 'mrs', 'ms', 'miss', 'dr', 'prof', 'sir'];
    let normalized = name.toLowerCase().trim();
    
    // Remove titles from beginning
    for (const title of titles) {
      if (normalized.startsWith(title + '.') || normalized.startsWith(title + ' ')) {
        normalized = normalized.replace(new RegExp(`^${title}\\.?\\s*`, 'i'), '');
      }
    }
    
    // Remove special characters except hyphens and apostrophes
    normalized = normalized.replace(/[^a-z\-'\s]/g, '');
    
    // Normalize multiple spaces
    normalized = normalized.replace(/\s+/g, ' ').trim();
    
    return normalized;
  }

  /**
   * Calculate Levenshtein distance between two strings
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} - Similarity score between 0 and 1
   */
  levenshteinSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    if (str1 === str2) return 1;
    
    const similarity = stringSimilarity.compareTwoStrings(str1.toLowerCase(), str2.toLowerCase());
    return similarity;
  }

  /**
   * Calculate Jaro-Winkler distance
   * Uses string-similarity's rating which is similar to Jaro-Winkler
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} - Similarity score between 0 and 1
   */
  jaroWinklerSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    if (str1.toLowerCase() === str2.toLowerCase()) return 1;
    
    // Use dice coefficient as approximation (string-similarity doesn't have Jaro-Winkler)
    return stringSimilarity.compareTwoStrings(str1.toLowerCase(), str2.toLowerCase());
  }

  /**
   * Phonetic matching using Double Metaphone
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} - Similarity score between 0 and 1
   */
  phoneticSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    
    const meta1 = doubleMetaphone(str1);
    const meta2 = doubleMetaphone(str2);
    
    // Check if any phonetic representations match
    if (meta1[0] === meta2[0] || meta1[0] === meta2[1] || 
        meta1[1] === meta2[0] || meta1[1] === meta2[1]) {
      return 0.9; // High similarity for phonetic match
    }
    
    // Check partial phonetic match
    const primarySimilarity = this.levenshteinSimilarity(meta1[0], meta2[0]);
    return primarySimilarity * 0.7; // Slightly lower weight for partial phonetic match
  }

  /**
   * Check if two names are nickname variations
   * @param {string} name1 - First name
   * @param {string} name2 - Second name
   * @returns {boolean} - True if names are nickname variations
   */
  areNicknames(name1, name2) {
    const normalized1 = this.normalizeName(name1);
    const normalized2 = this.normalizeName(name2);
    
    if (normalized1 === normalized2) return true;
    
    const nicknames1 = this.nicknames[normalized1] || [];
    const nicknames2 = this.nicknames[normalized2] || [];
    
    return nicknames1.includes(normalized2) || nicknames2.includes(normalized1);
  }

  /**
   * Match full names with various strategies
   * @param {string} name1 - First full name
   * @param {string} name2 - Second full name
   * @returns {object} - Match result with confidence and details
   */
  matchFullNames(name1, name2) {
    if (!name1 || !name2) {
      return { confidence: 0, matchType: 'none', details: {} };
    }

    const normalized1 = this.normalizeName(name1);
    const normalized2 = this.normalizeName(name2);
    
    // Exact match
    if (normalized1 === normalized2) {
      return { confidence: 1.0, matchType: 'exact', details: {} };
    }

    const parts1 = normalized1.split(' ');
    const parts2 = normalized2.split(' ');
    
    let totalScore = 0;
    let matchDetails = {
      firstName: 0,
      lastName: 0,
      middleName: 0,
      nickname: false,
      phonetic: 0,
      fuzzy: 0
    };

    // Compare first names
    if (parts1[0] && parts2[0]) {
      // Check for exact match
      if (parts1[0] === parts2[0]) {
        matchDetails.firstName = 1.0;
      }
      // Check for nickname match
      else if (this.areNicknames(parts1[0], parts2[0])) {
        matchDetails.firstName = 0.95;
        matchDetails.nickname = true;
      }
      // Check phonetic similarity
      else {
        const phoneticScore = this.phoneticSimilarity(parts1[0], parts2[0]);
        const fuzzyScore = this.levenshteinSimilarity(parts1[0], parts2[0]);
        matchDetails.firstName = Math.max(phoneticScore, fuzzyScore);
        if (phoneticScore > fuzzyScore) {
          matchDetails.phonetic = phoneticScore;
        } else {
          matchDetails.fuzzy = fuzzyScore;
        }
      }
    }

    // Compare last names
    const lastName1 = parts1[parts1.length - 1];
    const lastName2 = parts2[parts2.length - 1];
    
    if (lastName1 && lastName2) {
      if (lastName1 === lastName2) {
        matchDetails.lastName = 1.0;
      } else {
        // Last names should match more strictly
        const phoneticScore = this.phoneticSimilarity(lastName1, lastName2);
        const fuzzyScore = this.levenshteinSimilarity(lastName1, lastName2);
        matchDetails.lastName = Math.max(phoneticScore * 0.9, fuzzyScore);
      }
    }

    // Compare middle names/initials if present
    if (parts1.length > 2 && parts2.length > 2) {
      const middle1 = parts1.slice(1, -1).join(' ');
      const middle2 = parts2.slice(1, -1).join(' ');
      
      if (middle1 === middle2) {
        matchDetails.middleName = 1.0;
      } else if (middle1[0] === middle2[0]) {
        // Initial match
        matchDetails.middleName = 0.7;
      } else {
        matchDetails.middleName = this.levenshteinSimilarity(middle1, middle2) * 0.5;
      }
    }

    // Calculate weighted total score
    // First name: 40%, Last name: 45%, Middle name: 15%
    const firstNameWeight = 0.4;
    const lastNameWeight = 0.45;
    const middleNameWeight = 0.15;
    
    totalScore = (matchDetails.firstName * firstNameWeight) + 
                 (matchDetails.lastName * lastNameWeight);
    
    if (parts1.length > 2 && parts2.length > 2) {
      totalScore += (matchDetails.middleName * middleNameWeight);
    } else {
      // If no middle name, redistribute weight
      totalScore = totalScore / (firstNameWeight + lastNameWeight);
    }

    // Determine match type
    let matchType = 'none';
    if (totalScore >= 0.95) matchType = 'exact';
    else if (totalScore >= 0.85) matchType = 'strong';
    else if (totalScore >= 0.75) matchType = 'good';
    else if (totalScore >= 0.65) matchType = 'moderate';
    else if (totalScore >= 0.50) matchType = 'weak';
    else matchType = 'poor';

    return {
      confidence: Math.min(totalScore, 1.0),
      matchType,
      details: matchDetails
    };
  }

  /**
   * Match names with initials (e.g., "J. Smith" vs "John Smith")
   * @param {string} name1 - First name (possibly with initials)
   * @param {string} name2 - Second name
   * @returns {number} - Confidence score
   */
  matchWithInitials(name1, name2) {
    const normalized1 = this.normalizeName(name1);
    const normalized2 = this.normalizeName(name2);
    
    const parts1 = normalized1.split(' ');
    const parts2 = normalized2.split(' ');
    
    let score = 0;
    let matches = 0;
    let total = 0;
    
    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      if (parts1[i] && parts2[i]) {
        total++;
        
        // Check if one is an initial of the other
        if (parts1[i].length === 1 && parts2[i].startsWith(parts1[i])) {
          score += 0.8;
          matches++;
        } else if (parts2[i].length === 1 && parts1[i].startsWith(parts2[i])) {
          score += 0.8;
          matches++;
        } else if (parts1[i] === parts2[i]) {
          score += 1.0;
          matches++;
        } else {
          // Try fuzzy match
          const similarity = this.levenshteinSimilarity(parts1[i], parts2[i]);
          score += similarity;
          if (similarity > 0.7) matches++;
        }
      }
    }
    
    return total > 0 ? score / total : 0;
  }

  /**
   * Find best match from a list of candidates
   * @param {string} targetName - Name to match
   * @param {Array} candidates - Array of candidate names
   * @param {number} threshold - Minimum confidence threshold
   * @returns {Array} - Sorted array of matches with confidence scores
   */
  findBestMatches(targetName, candidates, threshold = 0.6) {
    const matches = [];
    
    for (const candidate of candidates) {
      const result = this.matchFullNames(targetName, candidate);
      
      if (result.confidence >= threshold) {
        matches.push({
          name: candidate,
          confidence: result.confidence,
          matchType: result.matchType,
          details: result.details
        });
      }
    }
    
    // Sort by confidence descending
    return matches.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Enhanced string similarity using multiple algorithms
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} - Combined similarity score
   */
  calculateEnhancedSimilarity(str1, str2) {
    if (!str1 || !str2) return 0;
    
    const normalized1 = this.normalizeName(str1);
    const normalized2 = this.normalizeName(str2);
    
    if (normalized1 === normalized2) return 1.0;
    
    // Calculate multiple similarity scores
    const levenshtein = this.levenshteinSimilarity(normalized1, normalized2);
    const phonetic = this.phoneticSimilarity(normalized1, normalized2);
    const jaro = this.jaroWinklerSimilarity(normalized1, normalized2);
    
    // Check for nickname match
    let nicknameBonus = 0;
    const parts1 = normalized1.split(' ');
    const parts2 = normalized2.split(' ');
    if (parts1[0] && parts2[0] && this.areNicknames(parts1[0], parts2[0])) {
      nicknameBonus = 0.2;
    }
    
    // Weighted average with nickname bonus
    const weightedScore = (levenshtein * 0.4) + (phonetic * 0.3) + (jaro * 0.3) + nicknameBonus;
    
    return Math.min(weightedScore, 1.0);
  }

  /**
   * Company name matching with business-specific logic
   * @param {string} company1 - First company name
   * @param {string} company2 - Second company name
   * @returns {number} - Similarity score
   */
  matchCompanyNames(company1, company2) {
    if (!company1 || !company2) return 0;
    
    // Normalize company names
    let norm1 = company1.toLowerCase().trim();
    let norm2 = company2.toLowerCase().trim();
    
    // Remove common suffixes
    const suffixes = ['inc', 'incorporated', 'llc', 'ltd', 'limited', 'corp', 'corporation', 
                     'company', 'co', 'group', 'holdings', 'partners', 'lp', 'plc'];
    
    for (const suffix of suffixes) {
      norm1 = norm1.replace(new RegExp(`\\b${suffix}\\b\\.?$`, 'i'), '').trim();
      norm2 = norm2.replace(new RegExp(`\\b${suffix}\\b\\.?$`, 'i'), '').trim();
    }
    
    // Remove punctuation
    norm1 = norm1.replace(/[^\w\s]/g, '').trim();
    norm2 = norm2.replace(/[^\w\s]/g, '').trim();
    
    if (norm1 === norm2) return 1.0;
    
    // Check if one contains the other (subsidiary/parent company)
    if (norm1.includes(norm2) || norm2.includes(norm1)) {
      return 0.85;
    }
    
    // Calculate similarity
    return this.levenshteinSimilarity(norm1, norm2);
  }
}

// Export singleton instance for convenience
export const fuzzyMatcher = new FuzzyMatcher();